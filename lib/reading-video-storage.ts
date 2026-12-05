import {env} from 'cloudflare:workers';
import {videoFileSignature,videoMultipartChunkSize,type VideoUploadDraft} from './reading-video';
import {readingVideoDb,type LessonRow} from './reading-video-store';

type Db=Awaited<ReturnType<typeof readingVideoDb>>;
type MultipartRow={upload_id:string;file_name:string;fingerprint:string;parts:string};

export class ReadingVideoUploadError extends Error{
 constructor(message:string,readonly status=400){super(message);}
}

export const readingVideoBucket=()=>env.READING_VIDEO_BUCKET;
const videoObjectKey=(id:string)=>`reading-videos/${id}`;
const fingerprintPattern=/^[a-f0-9]{64}$/;

function requireBucket(){
 const bucket=readingVideoBucket();
 if(!bucket) throw new ReadingVideoUploadError('تخزين الملفات الكبيرة غير متاح حاليًا.',503);
 return bucket;
}

export async function listReadingVideoDrafts(db:Db){
 const rows=await db.prepare(
  `SELECT l.id,l.title,l.file_size,l.received,m.file_name FROM reading_video_lessons l
   JOIN reading_video_multipart m ON m.lesson_id=l.id WHERE l.ready=0 AND l.created_at>?
   ORDER BY l.created_at DESC LIMIT 20`
 ).bind(Date.now()-7*86_400_000).all<{id:string;title:string;file_size:number;received:number;file_name:string}>();
 return rows.results.map((row):VideoUploadDraft=>({
  id:row.id,title:row.title,fileName:row.file_name,fileSize:row.file_size,received:row.received,
 }));
}

export async function beginReadingMultipart(db:Db,lesson:LessonRow,fileName:string,fingerprint:unknown){
 if(!fileName||typeof fingerprint!=='string'||!fingerprintPattern.test(fingerprint)){
  throw new ReadingVideoUploadError('تعذّر التحقق من الملف. أعد اختياره.');
 }
 const bucket=requireBucket();
 const upload=await bucket.createMultipartUpload(videoObjectKey(lesson.id),{httpMetadata:{contentType:lesson.mime!}});
 try {
  await db.batch([
   db.prepare('INSERT INTO reading_video_lessons(id,title,letters,duration_ms,mime,file_size,created_at) VALUES(?,?,?,?,?,?,?)')
    .bind(lesson.id,lesson.title,lesson.letters,lesson.duration_ms,lesson.mime,lesson.file_size,lesson.created_at),
   db.prepare('INSERT INTO reading_video_multipart(lesson_id,upload_id,file_name,fingerprint) VALUES(?,?,?,?)')
    .bind(lesson.id,upload.uploadId,fileName,fingerprint),
  ]);
 } catch(error){
  await upload.abort().catch(()=>{});
  throw error;
 }
 return {id:lesson.id,chunkSize:videoMultipartChunkSize,received:0};
}

export async function resumeReadingMultipart(db:Db,lesson:LessonRow,fingerprint:unknown,size:unknown){
 const row=await db.prepare('SELECT fingerprint FROM reading_video_multipart WHERE lesson_id=?').bind(lesson.id).first<{fingerprint:string}>();
 if(!row||row.fingerprint!==fingerprint||lesson.file_size!==size){
  throw new ReadingVideoUploadError('اختر ملف الفيديو نفسه الذي بدأت رفعه.',409);
 }
 return {id:lesson.id,chunkSize:videoMultipartChunkSize,received:lesson.received};
}

async function withMultipartLease<T>(db:Db,id:string,action:(row:MultipartRow,lease:string)=>Promise<T>){
 const lease=crypto.randomUUID(),now=Date.now();
 const row=await db.prepare(
  `UPDATE reading_video_multipart SET lease=?,lease_until=? WHERE lesson_id=? AND lease_until<=?
   RETURNING upload_id,file_name,fingerprint,parts`
 ).bind(lease,now+12*60_000,id,now).first<MultipartRow>();
 if(!row) throw new ReadingVideoUploadError('تجري معالجة هذا الفيديو. انتظر قليلًا ثم تابع الرفع.',409);
 try {return await action(row,lease);}
 finally {
  await db.prepare('UPDATE reading_video_multipart SET lease=NULL,lease_until=0 WHERE lesson_id=? AND lease=?')
   .bind(id,lease).run();
 }
}

function checkVideoStart(mime:string|null){
 const prefix=new Uint8Array(8);
 let read=0,valid=false;
 return new TransformStream<Uint8Array,Uint8Array>({
  transform(chunk,controller){
   if(valid){controller.enqueue(chunk);return;}
   const take=Math.min(prefix.length-read,chunk.length);
   prefix.set(chunk.subarray(0,take),read);
   read+=take;
   if(read<prefix.length) return;
   if(!videoFileSignature(prefix,mime)) throw new ReadingVideoUploadError('تنسيق الفيديو غير مدعوم.');
   valid=true;
   controller.enqueue(prefix);
   if(take<chunk.length) controller.enqueue(chunk.subarray(take));
  },
  flush(){if(!valid) throw new ReadingVideoUploadError('بداية ملف الفيديو غير مكتملة.');},
 });
}

export async function appendReadingMultipart(db:Db,lesson:LessonRow,part:number,body:ReadableStream<Uint8Array>){
 const bucket=requireBucket();
 const offset=part*videoMultipartChunkSize;
 const size=Math.min(videoMultipartChunkSize,lesson.file_size-offset);
 if(size<=0) throw new ReadingVideoUploadError('جزء خارج حجم الملف.');
 return withMultipartLease(db,lesson.id,async(row,lease)=>{
  const parts=JSON.parse(row.parts) as R2UploadedPart[];
  const deadline=AbortSignal.timeout(10*60_000);
  if(part<parts.length){
   await body.pipeTo(new WritableStream(),{signal:deadline});
   return;
  }
  if(part!==parts.length) throw new ReadingVideoUploadError('أرسل أجزاء الملف بالترتيب.',409);
  const upload=bucket.resumeMultipartUpload(videoObjectKey(lesson.id),row.upload_id);
  const source=part===0?body.pipeThrough(checkVideoStart(lesson.mime)):body;
  const {readable,writable}=new FixedLengthStream(size);
  const cancellation=new AbortController();
  const save=upload.uploadPart(part+1,readable).catch(error=>{
   cancellation.abort(error);
   throw error;
  });
  const [saved,written]=await Promise.allSettled([
   save,
   source.pipeTo(writable,{signal:AbortSignal.any([cancellation.signal,deadline])}),
  ]);
  if(written.status==='rejected') throw written.reason;
  if(saved.status==='rejected') throw saved.reason;
  const result=await db.batch([
   db.prepare('UPDATE reading_video_multipart SET parts=? WHERE lesson_id=? AND lease=?')
    .bind(JSON.stringify([...parts,saved.value]),lesson.id,lease),
   db.prepare(`UPDATE reading_video_lessons SET received=? WHERE id=? AND ready=0
     AND EXISTS(SELECT 1 FROM reading_video_multipart WHERE lesson_id=? AND lease=?)`)
    .bind(offset+size,lesson.id,lesson.id,lease),
  ]);
  if(result[1].meta.changes!==1) throw new ReadingVideoUploadError('تغيّرت عملية الرفع. استكملها من لوحة المعلم.',409);
 });
}

export async function finishReadingMultipart(db:Db,lesson:LessonRow){
 const bucket=requireBucket();
 return withMultipartLease(db,lesson.id,async row=>{
  const key=videoObjectKey(lesson.id);
  let object=await bucket.head(key);
  if(!object){
   const parts=JSON.parse(row.parts) as R2UploadedPart[];
   if(parts.length!==Math.ceil(lesson.file_size/videoMultipartChunkSize)){
    throw new ReadingVideoUploadError('رفع الفيديو غير مكتمل.',409);
   }
   object=await bucket.resumeMultipartUpload(key,row.upload_id).complete(parts);
  }
  if(object.size!==lesson.file_size) throw new ReadingVideoUploadError('حجم الفيديو المحفوظ غير مطابق.',409);
  await db.prepare('UPDATE reading_video_lessons SET ready=1,published=1 WHERE id=? AND received=file_size').bind(lesson.id).run();
 });
}

export async function cancelReadingMultipart(db:Db,lesson:LessonRow){
 const bucket=requireBucket();
 return withMultipartLease(db,lesson.id,async row=>{
  const current=await db.prepare('SELECT ready FROM reading_video_lessons WHERE id=?').bind(lesson.id).first<{ready:number}>();
  if(!current||current.ready) return;
  const key=videoObjectKey(lesson.id);
  await bucket.resumeMultipartUpload(key,row.upload_id).abort().catch(()=>{});
  await bucket.delete(key);
  await db.prepare('DELETE FROM reading_video_lessons WHERE id=? AND ready=0').bind(lesson.id).run();
 });
}

export function readReadingMultipart(id:string,range?:{offset:number;length:number}){
 return requireBucket().get(videoObjectKey(id),range?{range}:undefined);
}
