CREATE TABLE IF NOT EXISTS reading_video_lessons(
  id TEXT PRIMARY KEY, title TEXT NOT NULL, letters TEXT NOT NULL, duration_ms INTEGER NOT NULL,
  source_url TEXT, mime TEXT, file_size INTEGER NOT NULL DEFAULT 0, received INTEGER NOT NULL DEFAULT 0,
  ready INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS reading_video_chunks(
  lesson_id TEXT NOT NULL REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  part INTEGER NOT NULL, bytes BLOB NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(lesson_id,part));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS reading_video_viewers(
  lesson_id TEXT NOT NULL REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL, name TEXT NOT NULL, alias TEXT, ranges TEXT NOT NULL DEFAULT '[]',
  watched_ms INTEGER NOT NULL DEFAULT 0, skips INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0, score INTEGER, scored_at INTEGER,
  version INTEGER NOT NULL DEFAULT 0, reports TEXT NOT NULL DEFAULT '[]',
  joined_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(lesson_id,token_hash));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS reading_video_rank ON reading_video_viewers(lesson_id,score DESC,scored_at);
