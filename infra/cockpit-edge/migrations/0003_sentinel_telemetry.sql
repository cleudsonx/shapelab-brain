-- ShapeLab Cockpit Edge — Persistent Sentinel Uptime & Alert Cooldown (Namespace: sentinel_*)
-- Additive migration for shared D1 database (growth-core-db, LL-039).

CREATE TABLE IF NOT EXISTS sentinel_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL,
  probe_url TEXT NOT NULL,
  status TEXT NOT NULL, -- 'HEALTHY' | 'DEGRADED' | 'OFFLINE'
  http_status INTEGER,
  rtt_ms INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  checked_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sentinel_checks_product_time
  ON sentinel_checks (product_id, checked_at DESC);

CREATE TABLE IF NOT EXISTS sentinel_alert_state (
  product_id TEXT PRIMARY KEY,
  last_alert_at TEXT NOT NULL,
  last_status TEXT NOT NULL,
  consecutive_failures INTEGER NOT NULL DEFAULT 1
);
