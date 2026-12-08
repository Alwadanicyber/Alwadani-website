import {initiativeBody} from '@/lib/initiatives-core';
import {teacherAccess} from '@/lib/teacher';
import {lessonLetters,videoChunkSize,videoDurationLimit,videoFileLimit,videoFileSignature,videoLargeFileLimit,videoSoundQuestionsPerLetter,videoTypes,type TeacherVideoLesson} from '@/lib/reading-video';
import {finishReadingVideo,nextReadingVideoNumber,readingVideoDb,toVideoLesson,toWatchProgress,videoId,videoText,type LessonRow,type ViewerRow} from '@/lib/reading-video-store';

import {
 appendReadingMultipart,beginReadingMultipart,cancelReadingMultipart,finishReadingMultipart,
 listReadingVideoDrafts,readingVideoBucket,ReadingVideoUploadError,resumeReadingMultipart,
} from '@/lib/reading-video-storage';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers});
const error=(message:string,status=400)=>reply({error:message},status);
type Db=Awaited<ReturnType<typeof readingVideoDb>>;
const teacherAction=async (r:Request)=>r.headers.get('origin')===new URL(r.url).origin&&await teacherAccess();
const findLesson=(db:Db,id:string)=>db.prepare('SELECT * FROM reading_video_lessons WHERE id=?').bind(id).first<LessonRow>();
const activeLesson='NOT EXISTS (SELECT 1 FROM reading_video_trash WHERE lesson_id=reading_video_lessons.id)';

function toTeacherLesson(row:LessonRow):TeacherVideoLesson{
 return {...toVideoLesson(row),createdAt:row.created_at};
}

export async function GET(request:Request){
 try {
  if(!await teacherAccess()) return error('سجّل الدخول إلى مساحة المعلم.',403);
  const db=await readingVideoDb();
  const id=new URL(request.url).searchParams.get('id');
  if(!id){
   const large=Boolean(readingVideoBucket());
   const [[list,trash],nextNumber,drafts]=await Promise.all([
    db.batch<LessonRow>([
     db.prepare(`SELECT * FROM reading_video_lessons WHERE ready=1 AND ${activeLesson} ORDER BY lesson_number NULLS LAST,created_at,id LIMIT 100`),
     db.prepare(`SELECT l.* FROM reading_video_trash t JOIN reading_video_lessons l ON l.id=t.lesson_id
      ORDER BY t.deleted_at DESC LIMIT 100`),
    ]),
    db.prepare(`SELECT ${nextReadingVideoNumber} AS number`).first<number>('number'),
    large?listReadingVideoDrafts(db):[],
   ]);
   return reply({lessons:list.results.map(toTeacherLesson),trash:trash.results.map(toTeacherLesson),nextNumber,
    fileLimit:large?videoLargeFileLimit:videoFileLimit,drafts});
  }
  if(!videoId(id)) return error('الدرس غير موجود.',404);
  const item=await db.prepare(`SELECT * FROM reading_video_lessons WHERE id=? AND ${activeLesson}`).bind(id).first<LessonRow>();
  if(!item?.ready) return error('الدرس غير موجود.',404);
  const rows=await db.prepare(`SELECT * FROM reading_video_viewers WHERE lesson_id=?
   ORDER BY 1.0*score/COALESCE(score_total,?) DESC,completed DESC,watched_ms DESC,joined_at ASC LIMIT 500`)
   .bind(id,item.letters.length*videoSoundQuestionsPerLetter).all<ViewerRow>();
  return reply({rows:rows.results.map(row=>({name:row.name,alias:row.alias,...toWatchProgress(row,item)}))});
 } catch {
  return error('تعذّر تحميل دروس الفيديو.',503);
 }
}

function directVideo(value:unknown){
 if(typeof value!=='string'||value.length>1500) return null;
 try {
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password&&/\.(mp4|webm)$/i.test(url.pathname)?url.href:null;
 } catch {return null;}
}

export async function POST(request:Request){
 try {
  if(!await teacherAction(request)) return error('سجّل الدخول إلى مساحة المعلم.',403);
  let body:Record<string,unknown>;
  try {body=await initiativeBody(request);} catch {return error('الطلب غير صالح.');}
  const db=await readingVideoDb();
  if(body.action==='begin'||body.action==='link'){
   const title=videoText(body.title,100),letters=lessonLetters(body.letters),duration=Number(body.durationMs);
   if(!title||!letters||!Number.isSafeInteger(duration)||duration<1000||duration>videoDurationLimit){
    return error('أدخل عنوانًا، واختر الحروف، وأرفق فيديو مدته من ثانية إلى ٣٠ دقيقة.');
   }
   const id=crypto.randomUUID(),now=Date.now();
   if(body.action==='link'){
    const url=directVideo(body.url);
    if(!url) return error('أدخل رابط HTTPS مباشرًا لملف MP4 أو WebM.');
    await db.prepare(`INSERT INTO reading_video_lessons(id,title,letters,duration_ms,source_url,ready,published,created_at,lesson_number)
     VALUES(?,?,?,?,?,1,1,?,${nextReadingVideoNumber})`).bind(id,title,letters,duration,url,now).run();
    return reply({id},201);
   }
   const size=Number(body.size),mime=body.mime;
   if(!Number.isSafeInteger(size)||size<16||size>videoLargeFileLimit||!videoTypes.includes(mime as typeof videoTypes[number])){
    return error('اختر فيديو MP4 أو WebM بحجم لا يتجاوز ٥ جيجابايت.');
   }
   if(size>videoFileLimit){
    return reply(await beginReadingMultipart(db,{
     id,title,letters,duration_ms:duration,mime:mime as string,file_size:size,created_at:now,
     source_url:null,received:0,ready:0,published:0,lesson_number:null,
    },videoText(body.fileName,180),body.fingerprint),201);
   }
   await db.prepare('INSERT INTO reading_video_lessons(id,title,letters,duration_ms,mime,file_size,created_at) VALUES(?,?,?,?,?,?,?)').bind(id,title,letters,duration,mime,size,now).run();
   return reply({id,chunkSize:videoChunkSize,received:0},201);
  }
  if(!videoId(body.id)) return error('الدرس غير موجود.',404);
  const item=await findLesson(db,body.id);
  if(!item) return body.action==='cancel'?reply({ok:true}):error('الدرس غير موجود.',404);
  const multipart=item.file_size>videoFileLimit;
  if(body.action==='resume'&&multipart){
   return reply(await resumeReadingMultipart(db,item,body.fingerprint,body.size));
  }
  if(body.action==='cancel'){
   if(!item.ready&&multipart) await cancelReadingMultipart(db,item);
   else await db.prepare('DELETE FROM reading_video_lessons WHERE id=? AND ready=0').bind(item.id).run();
   return reply({ok:true});
  }
  if(body.action==='finish'){
   if(item.ready) return reply({id:item.id});
   if(item.received!==item.file_size) return error('رفع الفيديو غير مكتمل.',409);
   if(multipart){
    await finishReadingMultipart(db,item);
    return reply({id:item.id});
   }
   const audit=await db.prepare('SELECT COUNT(*) AS parts,SUM(length(bytes)) AS size FROM reading_video_chunks WHERE lesson_id=?').bind(item.id).first<{parts:number;size:number}>();
   if(audit?.size!==item.file_size||audit.parts!==Math.ceil(item.file_size/videoChunkSize)) return error('أجزاء الفيديو غير مكتملة.',409);
   await finishReadingVideo(db,item.id);
   return reply({id:item.id});
  }
  if(body.action==='delete'&&item.ready){
   await db.batch([
    db.prepare('INSERT OR IGNORE INTO reading_video_trash(lesson_id,deleted_at) VALUES(?,?)').bind(item.id,Date.now()),
    db.prepare('UPDATE reading_video_lessons SET published=0 WHERE id=?').bind(item.id),
   ]);
   return reply({ok:true});
  }
  if(body.action==='restore'&&item.ready){
   await db.prepare('DELETE FROM reading_video_trash WHERE lesson_id=?').bind(item.id).run();
   return reply({ok:true});
  }
  if(body.action==='publish'&&item.ready&&typeof body.published==='boolean'){
   const number=body.published?`,lesson_number=COALESCE(lesson_number,${nextReadingVideoNumber})`:'';
   const result=await db.prepare(`UPDATE reading_video_lessons SET published=?${number} WHERE id=? AND ${activeLesson}`).bind(body.published?1:0,item.id).run();
   if(!result.meta.changes) return error('استعد الدرس من المحذوفات أولًا.',409);
   return reply({ok:true});
  }
  return error('الإجراء غير صالح.');
 } catch(reason){
  if(reason instanceof ReadingVideoUploadError) return error(reason.message,reason.status);
  return error('تعذّر حفظ درس الفيديو.',503);
 }
}

export async function PUT(request:Request){
 try {
  if(!await teacherAction(request)) return error('الطلب غير مصرح به.',403);
  const query=new URL(request.url).searchParams;
  const id=query.get('id'),partText=query.get('part'),part=Number(partText);
  if(!videoId(id)||partText===null||!/^(0|[1-9]\d*)$/.test(partText)||!Number.isSafeInteger(part)) return error('جزء غير صالح.');
  const db=await readingVideoDb();
  const item=await findLesson(db,id);
  if(!item||item.ready) return error('عملية الرفع غير متاحة.',409);
  if(item.file_size>videoFileLimit){
   if(!request.body) return error('جزء فارغ.');
   await appendReadingMultipart(db,item,part,request.body);
   return reply({ok:true});
  }
  const offset=part*videoChunkSize,wanted=Math.min(videoChunkSize,item.file_size-offset);
  if(wanted<=0) return error('جزء خارج حجم الملف.');
  const reader=request.body?.getReader();
  if(!reader) return error('جزء فارغ.');
  const bytes=new Uint8Array(wanted);
  let length=0;
  while(true){
   const chunk=await reader.read();
   if(chunk.done) break;
   if(length+chunk.value.length>wanted){await reader.cancel();return error('جزء أكبر من المتوقع.',413);}
   bytes.set(chunk.value,length);
   length+=chunk.value.length;
  }
  if(length!==wanted||part===0&&!videoFileSignature(bytes,item.mime)) return error('الجزء تالف أو تنسيق الفيديو غير مدعوم.');
  const hash=await hashTokenFromBytes(bytes);
  const previous=await db.prepare('SELECT hash FROM reading_video_chunks WHERE lesson_id=? AND part=?').bind(id,part).first<{hash:string}>();
  if(previous) return previous.hash===hash?reply({ok:true}):error('الجزء مختلف عن الجزء المحفوظ.',409);
  if(item.received!==offset) return error('أجزاء الفيديو خارج الترتيب.',409);
  const result=await db.batch([
   db.prepare('INSERT OR IGNORE INTO reading_video_chunks(lesson_id,part,bytes,hash) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM reading_video_lessons WHERE id=? AND received=? AND ready=0)').bind(id,part,bytes.buffer,hash,id,offset),
   db.prepare('UPDATE reading_video_lessons SET received=? WHERE id=? AND received=? AND ready=0 AND EXISTS(SELECT 1 FROM reading_video_chunks WHERE lesson_id=? AND part=? AND hash=?)').bind(offset+wanted,id,offset,id,part,hash),
  ]);
  if(result[1].meta.changes!==1) return error('تغيّرت عملية الرفع. أعد المحاولة.',409);
  return reply({ok:true});
 } catch(reason){
  if(reason instanceof ReadingVideoUploadError) return error(reason.message,reason.status);
  return error('تعذّر رفع جزء من الفيديو.',503);
 }
}

async function hashTokenFromBytes(bytes:Uint8Array<ArrayBuffer>){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),value=>value.toString(16).padStart(2,'0')).join('');
}
