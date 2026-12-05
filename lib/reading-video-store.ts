import {database} from './database';
import {coveredTime,isVideoComplete,type VideoLesson,type WatchProgress,type WatchRange} from './reading-video';

const schema=[
 `CREATE TABLE IF NOT EXISTS reading_video_lessons(
  id TEXT PRIMARY KEY, title TEXT NOT NULL, letters TEXT NOT NULL, duration_ms INTEGER NOT NULL,
  source_url TEXT, mime TEXT, file_size INTEGER NOT NULL DEFAULT 0, received INTEGER NOT NULL DEFAULT 0,
  ready INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS reading_video_chunks(
  lesson_id TEXT NOT NULL REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  part INTEGER NOT NULL, bytes BLOB NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(lesson_id,part))`,
 `CREATE TABLE IF NOT EXISTS reading_video_viewers(
  lesson_id TEXT NOT NULL REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL, name TEXT NOT NULL, alias TEXT, ranges TEXT NOT NULL DEFAULT '[]',
  watched_ms INTEGER NOT NULL DEFAULT 0, skips INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0, score INTEGER, scored_at INTEGER,
  version INTEGER NOT NULL DEFAULT 0, reports TEXT NOT NULL DEFAULT '[]',
  joined_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(lesson_id,token_hash))`,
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

export async function readingVideoDb(){
 const db=database();
 let initialized=setup.get(db);
 if(!initialized){
  initialized=db.batch(schema.map(sql=>db.prepare(sql))).catch(error=>{setup.delete(db);throw error;});
  setup.set(db,initialized);
 }
 await initialized;
 return db;
}

export type LessonRow = {
 id:string; title:string; letters:string; duration_ms:number; source_url:string|null; mime:string|null;
 file_size:number; received:number; ready:number; published:number; created_at:number;
};
export type ViewerRow = {
 name:string; alias:string|null; ranges:string; watched_ms:number; skips:number; completed:number;
 score:number|null; version:number; reports:string; joined_at:number; updated_at:number;
};

const originalReadingVideo='https://github.com/Alwadanicyber/Alwadani-website/releases/download/Reading-video-1-A-G/_.TeachCraft.-.Google.Chrome.1448-06-25.16-18-17.mp4';
const optimizedReadingVideo={path:'/reading/lesson-media/alphabet-a-g.mp4',size:11_221_214};

export function readingVideoAsset(source:string|null){
 return source===originalReadingVideo?optimizedReadingVideo:null;
}

export function toVideoLesson(row:LessonRow):VideoLesson{
 return {
  id:row.id,title:row.title,letters:row.letters,durationMs:row.duration_ms,published:row.published===1,
  videoUrl:readingVideoAsset(row.source_url)||!row.source_url?`/api/reading-videos/media?id=${row.id}`:row.source_url,
 };
}

export function toWatchProgress(row:ViewerRow,durationMs:number):WatchProgress{
 const ranges=JSON.parse(row.ranges) as WatchRange[];
 const coveredMs=coveredTime(ranges);
 return {
  coveredMs,watchedMs:row.watched_ms,skipped:row.skips,score:row.score,
  complete:isVideoComplete(ranges,durationMs),
  resumeMs:ranges[0]&&ranges[0][0]<=100?ranges[0][1]:0,
 };
}

export function videoId(id:unknown):id is string{
 return typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
}

export function videoText(value:unknown,max:number){
 return typeof value==='string'?value.trim().normalize('NFC').replace(/\s+/g,' ').slice(0,max):'';
}
