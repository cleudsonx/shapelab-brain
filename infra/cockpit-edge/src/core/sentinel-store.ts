/**
 * ShapeLab Sentinel D1 Store (Graceful Degradation)
 * Persists uptime/latency history and alert cooldowns in shared D1 (sentinel_* namespace).
 * Silently degrades if AUTH_DB is absent or migration 0003 has not yet been applied.
 */

export interface SentinelCheckRecord {
  productId: string;
  probeUrl: string;
  status: "HEALTHY" | "DEGRADED" | "OFFLINE";
  httpStatus: number | null;
  rttMs: number;
  errorMessage?: string | null;
  checkedAt?: string;
}

export async function recordSentinelChecks(db: any, checks: SentinelCheckRecord[]): Promise<boolean> {
  if (!db || !Array.isArray(checks) || checks.length === 0) return false;
  try {
    const stmt = db.prepare(
      `INSERT INTO sentinel_checks (product_id, probe_url, status, http_status, rtt_ms, error_message, checked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const batch = checks.map((c) =>
      stmt.bind(
        c.productId,
        c.probeUrl,
        c.status,
        c.httpStatus,
        Math.max(0, Math.round(c.rttMs || 0)),
        c.errorMessage ? String(c.errorMessage).slice(0, 300) : null,
        c.checkedAt || new Date().toISOString()
      )
    );
    await db.batch(batch);
    return true;
  } catch {
    return false;
  }
}

export async function filterFreshFailuresWithD1(
  db: any,
  failures: SentinelCheckRecord[],
  cooldownMs: number,
  nowMs: number = Date.now()
): Promise<SentinelCheckRecord[]> {
  if (!db || failures.length === 0) return failures;
  const fresh: SentinelCheckRecord[] = [];
  for (const f of failures) {
    try {
      const row = await db
        .prepare(`SELECT last_alert_at FROM sentinel_alert_state WHERE product_id = ?`)
        .bind(f.productId)
        .first();
      const lastAtMs = row?.last_alert_at ? Date.parse(String(row.last_alert_at)) : 0;
      if (!lastAtMs || Number.isNaN(lastAtMs) || nowMs - lastAtMs >= cooldownMs) {
        fresh.push(f);
      }
    } catch {
      fresh.push(f);
    }
  }
  return fresh;
}

export async function markSentinelAlertsSent(
  db: any,
  failures: SentinelCheckRecord[],
  nowIso: string = new Date().toISOString()
): Promise<void> {
  if (!db || failures.length === 0) return;
  try {
    const stmt = db.prepare(
      `INSERT INTO sentinel_alert_state (product_id, last_alert_at, last_status, consecutive_failures)
       VALUES (?, ?, ?, 1)
       ON CONFLICT(product_id) DO UPDATE SET
         last_alert_at = excluded.last_alert_at,
         last_status = excluded.last_status,
         consecutive_failures = sentinel_alert_state.consecutive_failures + 1`
    );
    await db.batch(failures.map((f) => stmt.bind(f.productId, nowIso, f.errorMessage || String(f.httpStatus || f.status))));
  } catch {
    // ignore if migration 0003 not yet applied
  }
}

export async function getOpenSentinelAlertProductIds(
  db: any,
  candidateIds: string[]
): Promise<string[]> {
  if (!db || !Array.isArray(candidateIds) || candidateIds.length === 0) return [];
  const openIds: string[] = [];
  for (const id of candidateIds) {
    try {
      const row = await db
        .prepare(`SELECT product_id FROM sentinel_alert_state WHERE product_id = ? LIMIT 1`)
        .bind(id)
        .first();
      if (row?.product_id) {
        openIds.push(id);
      }
    } catch {
      // ignore if migration 0003 not yet applied
    }
  }
  return openIds;
}

export async function clearSentinelAlertState(db: any, healthyProductIds: string[]): Promise<void> {
  if (!db || healthyProductIds.length === 0) return;
  try {
    const stmt = db.prepare(`DELETE FROM sentinel_alert_state WHERE product_id = ?`);
    await db.batch(healthyProductIds.map((id) => stmt.bind(id)));
  } catch {
    // ignore if migration 0003 not yet applied
  }
}

export async function getLatestSentinelStatusMap(
  db: any
): Promise<Map<string, { status: "HEALTHY" | "DEGRADED" | "OFFLINE"; httpStatus: number | null; rttMs: number; errorMessage: string | null; checkedAt: string }>> {
  const map = new Map<string, { status: "HEALTHY" | "DEGRADED" | "OFFLINE"; httpStatus: number | null; rttMs: number; errorMessage: string | null; checkedAt: string }>();
  if (!db) return map;
  try {
    const res = await db
      .prepare(
        `SELECT s.product_id, s.status, s.http_status, s.rtt_ms, s.error_message, s.checked_at
         FROM sentinel_checks s
         INNER JOIN (
           SELECT product_id, MAX(checked_at) AS max_at
           FROM sentinel_checks
           GROUP BY product_id
         ) latest
         ON s.product_id = latest.product_id AND s.checked_at = latest.max_at`
      )
      .all();
    for (const row of Array.isArray(res?.results) ? res.results : []) {
      map.set(String(row.product_id), {
        status: row.status === "OFFLINE" ? "OFFLINE" : row.status === "DEGRADED" ? "DEGRADED" : "HEALTHY",
        httpStatus: typeof row.http_status === "number" ? row.http_status : null,
        rttMs: Number(row.rtt_ms || 0),
        errorMessage: row.error_message ? String(row.error_message) : null,
        checkedAt: String(row.checked_at || ""),
      });
    }
  } catch {
    // Graceful degradation if migration 0003 not yet applied
  }
  return map;
}

export async function getSentinelHistory(db: any, productId?: string | null, limit: number = 50) {
  if (!db) return { available: false, checks: [] };
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  try {
    const res = productId
      ? await db
          .prepare(
            `SELECT product_id, probe_url, status, http_status, rtt_ms, error_message, checked_at
             FROM sentinel_checks WHERE product_id = ? ORDER BY checked_at DESC LIMIT ?`
          )
          .bind(productId, safeLimit)
          .all()
      : await db
          .prepare(
            `SELECT product_id, probe_url, status, http_status, rtt_ms, error_message, checked_at
             FROM sentinel_checks ORDER BY checked_at DESC LIMIT ?`
          )
          .bind(safeLimit)
          .all();
    return { available: true, checks: Array.isArray(res?.results) ? res.results : [] };
  } catch {
    return { available: false, checks: [] };
  }
}
