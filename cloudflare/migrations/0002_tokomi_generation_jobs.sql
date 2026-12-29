CREATE TABLE IF NOT EXISTS tok_generation_job (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('queued','running','completed','failed')),
  request_payload TEXT NOT NULL,
  result_payload TEXT,
  error_message TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  started_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_tok_generation_job_status_created
  ON tok_generation_job(status, created_at);