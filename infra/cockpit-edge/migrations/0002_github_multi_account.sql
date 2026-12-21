-- ShapeLab Cockpit Edge — Multi-Account GitHub Connections & Owner Grants
-- Bank: growth-core-db (Free Tier, zero extra cost)

CREATE TABLE IF NOT EXISTS user_github_connections (
  user_id TEXT PRIMARY KEY REFERENCES auth_users(id),
  github_login TEXT NOT NULL,
  auth_type TEXT NOT NULL DEFAULT 'fine_grained_pat', -- fine_grained_pat | oauth
  token_ciphertext TEXT NOT NULL,                     -- AES-256-GCM base64 (iv + ciphertext)
  connected_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS github_owner_grants (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES auth_users(id),
  user_email TEXT NOT NULL,
  target_owner TEXT NOT NULL DEFAULT 'cleudsonx',
  requested_repo TEXT,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',             -- PENDING | APPROVED | REJECTED | REVOKED
  max_repos INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  approved_by TEXT,
  approved_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_github_grants_user ON github_owner_grants(user_id, status);
