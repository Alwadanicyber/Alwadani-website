CREATE TABLE IF NOT EXISTS reading_video_trash(
  lesson_id TEXT PRIMARY KEY REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  deleted_at INTEGER NOT NULL
);
