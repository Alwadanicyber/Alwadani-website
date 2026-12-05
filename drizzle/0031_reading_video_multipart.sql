CREATE TABLE IF NOT EXISTS reading_video_multipart(
  lesson_id TEXT PRIMARY KEY REFERENCES reading_video_lessons(id) ON DELETE CASCADE,
  upload_id TEXT NOT NULL, file_name TEXT NOT NULL, fingerprint TEXT NOT NULL,
  parts TEXT NOT NULL DEFAULT '[]', lease TEXT, lease_until INTEGER NOT NULL DEFAULT 0);
