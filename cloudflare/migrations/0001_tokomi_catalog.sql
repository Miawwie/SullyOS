CREATE TABLE IF NOT EXISTS tok_product (id TEXT PRIMARY KEY, store_id TEXT NOT NULL, payload TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_tok_product_store ON tok_product(store_id);
CREATE TABLE IF NOT EXISTS tok_store (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tok_admin_attempt (ip TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, window_start INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tok_admin_config (id TEXT PRIMARY KEY, pin_hash TEXT NOT NULL);
