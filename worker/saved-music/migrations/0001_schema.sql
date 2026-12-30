CREATE TABLE IF NOT EXISTS sm_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sm_sessions (
  token_hash TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sm_uploads (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  upload_url TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sm_songs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_email TEXT NOT NULL,
  drive_file_id TEXT NOT NULL UNIQUE,
  md5_checksum TEXT,
  title TEXT NOT NULL,
  artist TEXT NOT NULL DEFAULT '',
  album TEXT NOT NULL DEFAULT '',
  genre TEXT NOT NULL DEFAULT '',
  year INTEGER,
  duration REAL NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  uploaded_at TEXT NOT NULL,
  favorite INTEGER NOT NULL DEFAULT 0,
  play_count INTEGER NOT NULL DEFAULT 0,
  last_played_at TEXT,
  artwork_url TEXT
);
CREATE INDEX IF NOT EXISTS sm_songs_owner_uploaded ON sm_songs(owner_email,uploaded_at DESC);
CREATE INDEX IF NOT EXISTS sm_songs_owner_md5 ON sm_songs(owner_email,md5_checksum);
CREATE TABLE IF NOT EXISTS sm_playlists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_email TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_url TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sm_playlist_items (
  playlist_id INTEGER NOT NULL,
  song_id INTEGER NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY(playlist_id,song_id)
);
CREATE TABLE IF NOT EXISTS sm_shares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_email TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('song','playlist')),
  target_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER,
  created_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sm_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_email TEXT NOT NULL,
  song_id INTEGER NOT NULL,
  position REAL NOT NULL DEFAULT 0,
  played_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sm_history_owner_played ON sm_history(owner_email,played_at DESC);
