import {database} from './database';
import {coveredTime,isVideoComplete,videoSoundQuestionsPerLetter,type VideoLesson,type WatchProgress,type WatchRange} from './reading-video';

const schema=[
 `CREATE TABLE IF NOT EXISTS reading_video_profiles(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, code_hash TEXT NOT NULL UNIQUE)`,
 `CREATE TABLE IF NOT EXISTS reading_video_profile_sessions(
  token_hash TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES reading_video_profiles(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL)`,
 'CREATE INDEX IF NOT EXISTS reading_video_profile_sessions_expiry ON reading_video_profile_sessions(expires)',
 `CREATE TABLE IF NOT EXISTS reading_video_code_attempts(
  bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS reading_video_lessons(
  id TEXT PRIMARY KEY, title TEXT NOT NULL, letters TEXT NOT NULL, duration_ms INTEGER NOT NULL,
  source_url TEXT, mime TEXT, file_size INTEGER NOT NULL DEFAULT 0, received INTEGER NOT NULL DEFAULT 0,
  ready INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
  lesson_number INTEGER)`,
 `CREATE TABLE IF NOT EXISTS reading_video_chunks(
  lesson_id TEXT NOT NULL REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  part INTEGER NOT NULL, bytes BLOB NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(lesson_id,part))`,
 `CREATE TABLE IF NOT EXISTS reading_video_viewers(
  lesson_id TEXT NOT NULL REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL, name TEXT NOT NULL, alias TEXT, ranges TEXT NOT NULL DEFAULT '[]',
  watched_ms INTEGER NOT NULL DEFAULT 0, skips INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0, score INTEGER, score_total INTEGER, scored_at INTEGER,
  version INTEGER NOT NULL DEFAULT 0, reports TEXT NOT NULL DEFAULT '[]',
  joined_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  profile_id TEXT REFERENCES reading_video_profiles(id), PRIMARY KEY(lesson_id,token_hash))`,
 `CREATE TABLE IF NOT EXISTS reading_video_multipart(
  lesson_id TEXT PRIMARY KEY REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  upload_id TEXT NOT NULL, file_name TEXT NOT NULL, fingerprint TEXT NOT NULL,
  parts TEXT NOT NULL DEFAULT '[]', lease TEXT, lease_until INTEGER NOT NULL DEFAULT 0)`,
 `CREATE TABLE IF NOT EXISTS reading_video_trash(
  lesson_id TEXT PRIMARY KEY REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  deleted_at INTEGER NOT NULL)`,
 'CREATE INDEX IF NOT EXISTS reading_video_rank ON reading_video_viewers(lesson_id,score DESC,scored_at)',
];
const setup=new WeakMap<object,Promise<unknown>>();
export const nextReadingVideoNumber='(SELECT COALESCE(MAX(lesson_number),0)+1 FROM reading_video_lessons)';

async function initializeReadingVideoDb(db:ReturnType<typeof database>){
 await db.batch(schema.map(sql=>db.prepare(sql)));
 for(const [table,column,definition] of [
  ['reading_video_viewers','score_total','INTEGER'],
  ['reading_video_lessons','lesson_number','INTEGER'],
  ['reading_video_viewers','profile_id','TEXT REFERENCES reading_video_profiles(id)'],
 ]){
  const hasColumn=async()=>{
   const {results}=await db.prepare(`PRAGMA table_info(${table})`).all<{name:string}>();
   return results.some(field=>field.name===column);
  };
  if(await hasColumn()) continue;
  try {await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`).run();}
  catch(error){if(!await hasColumn()) throw error;}
 }
 await db.batch([
  db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS reading_video_lesson_number ON reading_video_lessons(lesson_number)'),
  db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS reading_video_profile_lesson ON reading_video_viewers(profile_id,lesson_id)'),
  db.prepare(`UPDATE reading_video_lessons AS lesson SET lesson_number=legacy.number
   FROM (SELECT id,${nextReadingVideoNumber}-1+ROW_NUMBER() OVER (ORDER BY created_at,id) AS number
    FROM reading_video_lessons WHERE ready=1 AND published=1 AND lesson_number IS NULL) AS legacy
   WHERE lesson.id=legacy.id AND lesson.lesson_number IS NULL`),
 ]);
}

export async function readingVideoDb(){
 const db=database();
 let initialized=setup.get(db);
 if(!initialized){
  initialized=initializeReadingVideoDb(db).catch(error=>{setup.delete(db);throw error;});
  setup.set(db,initialized);
 }
 await initialized;
 return db;
}

export type LessonRow = {
 id:string; lesson_number:number|null; title:string; letters:string; duration_ms:number; source_url:string|null; mime:string|null;
 file_size:number; received:number; ready:number; published:number; created_at:number;
};

export function finishReadingVideo(db:ReturnType<typeof database>,id:string){
 return db.prepare(`UPDATE reading_video_lessons SET ready=1,published=1,
  lesson_number=COALESCE(lesson_number,${nextReadingVideoNumber}) WHERE id=? AND received=file_size`).bind(id).run();
}
export type ViewerRow = {
 token_hash:string; name:string; alias:string|null; ranges:string; watched_ms:number; skips:number; completed:number;
 score:number|null; score_total:number|null; version:number; reports:string; joined_at:number; updated_at:number;
};

const readingVideoReleases=[
 {url:'https://github.com/Alwadanicyber/Alwadani-website/releases/download/Reading-video-1-A-G/_.TeachCraft.-.Google.Chrome.1448-06-25.16-18-17.mp4',
  mime:'video/mp4',size:200_155_647},
 {url:'https://github.com/Alwadanicyber/Alwadani-website/releases/download/reading-video-H-M/lesson.2.mp4',
  mime:'video/mp4',size:28_924_548},
];

export function readingVideoRelease(sourceUrl:string|null){
 return readingVideoReleases.find(release=>release.url===sourceUrl);
}

export function toVideoLesson(row:LessonRow):VideoLesson{
 return {
  id:row.id,number:row.lesson_number,title:row.title,letters:row.letters,durationMs:row.duration_ms,published:row.published===1,
  videoUrl:row.source_url&&!readingVideoRelease(row.source_url)?row.source_url:`/api/reading-videos/media?id=${row.id}`,
 };
}

export function toWatchProgress(row:ViewerRow,lesson:Pick<LessonRow,'duration_ms'|'letters'>):WatchProgress{
 const ranges=JSON.parse(row.ranges) as WatchRange[];
 const coveredMs=coveredTime(ranges);
 return {
  coveredMs,watchedMs:row.watched_ms,skipped:row.skips,score:row.score,
  scoreTotal:row.score===null?null:row.score_total??lesson.letters.length*videoSoundQuestionsPerLetter,
  complete:isVideoComplete(ranges,lesson.duration_ms),
  resumeMs:ranges[0]&&ranges[0][0]<=100?ranges[0][1]:0,
 };
}

export function videoId(id:unknown):id is string{
 return typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
}

export function videoText(value:unknown,max:number){
 return typeof value==='string'?value.trim().normalize('NFC').replace(/\s+/g,' ').slice(0,max):'';
}
