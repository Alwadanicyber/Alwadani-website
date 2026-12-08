import {cookieName,hashToken,identity} from './student-session';
import {videoId,type LessonRow,type ViewerRow,type readingVideoDb} from './reading-video-store';

type Db=Awaited<ReturnType<typeof readingVideoDb>>;
type Profile={id:string;name:string};
type ProfileSession=Profile&{sessionHash:string};
const sessionSeconds=30*86400;
const codeLength=20;
const guestCookiePrefix=cookieName('video-');
const codeHash=(code:string)=>hashToken(`reading-video-code:${code}`);

export function videoViewerCookie(request:Request,raw:string,lessonId?:string){
 const secure=new URL(request.url).protocol==='https:';
 const name=lessonId?cookieName('video-'+lessonId):profileCookieName(request);
 return `${name}=${raw}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${raw?sessionSeconds:0}${secure?'; Secure':''}`;
}

function profileCookieName(request:Request){
 return new URL(request.url).protocol==='https:'?'__Host-teachcraft_reading':'teachcraft_reading_local';
}

export async function readingVideoSession(db:Db,request:Request){
 const name=profileCookieName(request)+'=';
 const raw=request.headers.get('cookie')?.split(';').map(value=>value.trim()).find(value=>value.startsWith(name))?.slice(name.length);
 if(!videoId(raw)) return null;
 return db.prepare(`SELECT p.id,p.name,s.token_hash AS sessionHash
  FROM reading_video_profile_sessions s JOIN reading_video_profiles p ON p.id=s.profile_id
  WHERE s.token_hash=? AND s.expires>?`).bind(await hashToken(raw),Date.now()).first<ProfileSession>();
}

export function profileViewer(db:Db,lessonId:string,profileId:string){
 return db.prepare('SELECT * FROM reading_video_viewers WHERE lesson_id=? AND profile_id=?')
  .bind(lessonId,profileId).first<ViewerRow>();
}

export async function readingVideoViewer(db:Db,request:Request,lessonId:string,profile:Profile|null){
 if(profile) return profileViewer(db,lessonId,profile.id);
 const guest=await identity(request,'video-'+lessonId);
 if(!guest) return null;
 return db.prepare('SELECT * FROM reading_video_viewers WHERE lesson_id=? AND token_hash=? AND profile_id IS NULL')
  .bind(lessonId,guest).first<ViewerRow>();
}

function insertViewer(db:Db,lessonId:string,tokenHash:string,name:string,alias:string|null,now:number,profileId:string|null){
 return db.prepare(`INSERT INTO reading_video_viewers(lesson_id,token_hash,name,alias,joined_at,updated_at,profile_id)
  SELECT ?,?,?,?,?,?,? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM reading_video_profiles WHERE id=?)
  ON CONFLICT(profile_id,lesson_id) DO NOTHING`).bind(lessonId,tokenHash,name,alias,now,now,profileId,profileId,profileId);
}

export async function joinVideoLesson(db:Db,lessonId:string,name:string,alias:string|null,profile:Profile|null){
 const raw=crypto.randomUUID(),hashed=await hashToken(raw);
 await insertViewer(db,lessonId,hashed,name,alias,Date.now(),profile?.id??null).run();
 const student=profile?await profileViewer(db,lessonId,profile.id):await db.prepare(
  'SELECT * FROM reading_video_viewers WHERE lesson_id=? AND token_hash=?').bind(lessonId,hashed).first<ViewerRow>();
 if(!student) throw new Error('Reading enrollment unavailable');
 return {student,raw};
}

function createCode(){
 let code='';
 while(code.length<codeLength){
  for(const byte of crypto.getRandomValues(new Uint8Array(24))){
   if(byte>=250) continue;
   code+=String(byte%10);
   if(code.length===codeLength) break;
  }
 }
 return code;
}

function normalizeCode(value:unknown){
 if(typeof value!=='string'||value.length>64) return null;
 const code=value.replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)&15)).replace(/[\s-]/g,'');
 return code.length===codeLength&&/^\d+$/.test(code)?code:null;
}

async function guestCookies(request:Request){
 const tokens=new Map<string,string>();
 for(const cookie of request.headers.get('cookie')?.split(';')??[]){
  const [name,token]=cookie.trim().split('=');
  if(!name.startsWith(guestCookiePrefix)||!videoId(token)) continue;
  const lessonId=name.slice(guestCookiePrefix.length).replaceAll('_','-');
  if(videoId(lessonId)&&!tokens.has(lessonId)) tokens.set(lessonId,token);
 }
 return JSON.stringify(await Promise.all([...tokens].map(async ([id,token])=>[id,await hashToken(token)])));
}

export async function createVideoProfile(db:Db,request:Request,lesson:LessonRow,name:string,alias:string|null,guest:ViewerRow|null){
 const id=crypto.randomUUID(),code=createCode(),raw=crypto.randomUUID(),now=Date.now();
 const [hash,sessionHash,guestKeys]=await Promise.all([codeHash(code),hashToken(raw),guestCookies(request)]);
 const [created]=await db.batch([
  db.prepare(`INSERT INTO reading_video_profiles(id,name,code_hash)
   SELECT ?,?,? WHERE ? IS NULL OR EXISTS (
    SELECT 1 FROM reading_video_viewers WHERE lesson_id=? AND token_hash=? AND profile_id IS NULL
   ) ON CONFLICT(code_hash) DO NOTHING`).bind(id,name,hash,guest?.token_hash??null,lesson.id,guest?.token_hash??null),
  // Only import anonymous records proved by this browser's lesson cookies and the same name.
  db.prepare(`UPDATE reading_video_viewers SET profile_id=? WHERE profile_id IS NULL AND name=?
   AND EXISTS (SELECT 1 FROM reading_video_profiles WHERE id=?) AND (lesson_id,token_hash) IN (
    SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?)
   )`).bind(id,name,id,guestKeys),
  insertViewer(db,lesson.id,sessionHash,name,alias,now,id),
  db.prepare('DELETE FROM reading_video_profile_sessions WHERE expires<=?').bind(now),
  db.prepare(`INSERT INTO reading_video_profile_sessions(token_hash,profile_id,expires)
   SELECT ?,id,? FROM reading_video_profiles WHERE id=?`).bind(sessionHash,now+sessionSeconds*1000,id),
 ]);
 if(!created.meta.changes) return null;
 const student=await profileViewer(db,lesson.id,id);
 if(!student) throw new Error('Reading enrollment unavailable');
 return {code,raw,student};
}

export async function restoreVideoProfile(db:Db,request:Request,value:unknown,previous:ProfileSession|null){
 const code=normalizeCode(value);
 if(!code) return {status:'invalid'} as const;
 const now=Date.now();
 const bucket=await hashToken(`reading-video:${request.headers.get('cf-connecting-ip')??'local'}`);
 const attempt=await db.prepare(`INSERT INTO reading_video_code_attempts(bucket,count,expires) VALUES(?,1,?)
  ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE MIN(count+1,61) END,
  expires=CASE WHEN expires<=? THEN ? ELSE expires END RETURNING count,expires`)
  .bind(bucket,now+300000,now,now,now+300000).first<{count:number;expires:number}>();
 if(!attempt||attempt.count>60) return {status:'limited'} as const;
 const profile=await db.prepare('SELECT id,name FROM reading_video_profiles WHERE code_hash=?')
  .bind(await codeHash(code)).first<Profile>();
 if(!profile) return {status:'invalid'} as const;
 const raw=crypto.randomUUID();
 await db.batch([
  db.prepare('DELETE FROM reading_video_profile_sessions WHERE expires<=? OR token_hash=?').bind(now,previous?.sessionHash??null),
  db.prepare('INSERT INTO reading_video_profile_sessions(token_hash,profile_id,expires) VALUES(?,?,?)')
   .bind(await hashToken(raw),profile.id,now+sessionSeconds*1000),
  db.prepare('DELETE FROM reading_video_code_attempts WHERE expires<=?').bind(now),
  db.prepare('UPDATE reading_video_code_attempts SET count=MAX(0,count-1) WHERE bucket=? AND expires=?').bind(bucket,attempt.expires),
 ]);
 return {status:'ok',raw,profile} as const;
}

export async function endVideoSession(db:Db,profile:ProfileSession|null){
 if(profile) await db.prepare('DELETE FROM reading_video_profile_sessions WHERE token_hash=?').bind(profile.sessionHash).run();
}
