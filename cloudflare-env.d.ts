declare namespace Cloudflare {
  interface Env {
    ASSETS?: Fetcher;
    DB?: D1Database;
    AI?: Ai;
    TEACHER_SETUP_KEY?: string;
    BUCKET?: R2Bucket;
    READING_VIDEO_BUCKET?: R2Bucket;
  }
}
