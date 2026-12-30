ALTER TABLE sm_songs ADD COLUMN deleted_at TEXT;
CREATE INDEX IF NOT EXISTS sm_songs_owner_deleted ON sm_songs(owner_email,deleted_at);
