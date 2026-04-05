import { DbClient } from "./client";

export async function runMigrations(db: DbClient): Promise<void> {
    await db.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

    await db.query(`
    CREATE TABLE IF NOT EXISTS extractions (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id),
      job_id TEXT,
      file_hash TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      status TEXT NOT NULL,
      fields TEXT,
      raw_llm_response TEXT,
      confidence TEXT,
      repaired INTEGER NOT NULL DEFAULT 0,
      error_code TEXT,
      error_message TEXT,
      processing_time_ms INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

    await db.query(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      extraction_id TEXT NOT NULL REFERENCES extractions(id),
      status TEXT NOT NULL,
      retryable INTEGER NOT NULL DEFAULT 0,
      queued_at TEXT NOT NULL,
      started_at TEXT,
      completed_at TEXT,
      error_code TEXT,
      error_message TEXT
    )
  `);

    await db.query(`
    CREATE TABLE IF NOT EXISTS validations (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id),
      status TEXT NOT NULL,
      result TEXT,
      raw_llm_response TEXT,
      error_code TEXT,
      created_at TEXT NOT NULL
    )
  `);

    await db.query(
        `CREATE INDEX IF NOT EXISTS idx_extractions_session_hash ON extractions(session_id, file_hash)`,
    );
    await db.query(
        `CREATE INDEX IF NOT EXISTS idx_extractions_session_status ON extractions(session_id, status)`,
    );
    await db.query(
        `CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status)`,
    );
}
