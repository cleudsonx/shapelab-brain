-- ShapeLab Cockpit Edge — Admin-Gated Zero-Trust Auth Schema (Cloudflare D1 Free Tier)
-- Admin Master: cleudsonx@gmail.com

CREATE TABLE IF NOT EXISTS auth_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL', -- PENDING_APPROVAL | APPROVED | REJECTED | REVOKED
  role TEXT NOT NULL DEFAULT 'VIEWER',             -- SUPER_ADMIN | SQUAD_OPERATOR | PRODUCT_SCOPED | VIEWER
  requested_profile TEXT,
  justification TEXT,
  allowed_products_json TEXT NOT NULL DEFAULT '[]',
  expires_at TEXT,
  approved_by TEXT,
  approved_at TEXT,
  sessions_revoked_before TEXT,
  passkey_credential_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES auth_users(id),
  token_sha256 TEXT UNIQUE NOT NULL,
  device_id TEXT,
  aal_level TEXT NOT NULL DEFAULT 'AAL1',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL,
  locked_until TEXT
);

CREATE TABLE IF NOT EXISTS auth_audit_worm (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  target_email TEXT,
  detail_json TEXT,
  prev_hash TEXT,
  entry_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
