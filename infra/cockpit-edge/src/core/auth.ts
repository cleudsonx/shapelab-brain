/**
 * ShapeLab Cockpit Edge — Zero-Trust Auth & Admin-Gated Onboarding (Zero Dependencies)
 * Implements PBKDF2-HMAC-SHA256 (100k iterations), constant-time comparison,
 * double-key rate limiting (email + IP), synthetic account blocking, WORM audit chain,
 * and mandatory SUPER_ADMIN approval (cleudsonx@gmail.com).
 */

export const MASTER_ADMIN_EMAIL = "cleudsonx@gmail.com";
export const PBKDF2_ITERATIONS = 100_000;
export const SESSION_COOKIE_NAME = "shapelab_session";
export const SESSION_TTL_HOURS = 24 * 7; // 7 days
export const RATE_LIMIT_MAX_FAILURES = 5;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 min
export const RATE_LIMIT_LOCK_SECONDS = 900;

export const ALLOWED_ROLES = new Set(["SQUAD_OPERATOR", "PRODUCT_SCOPED", "VIEWER"]);
export const VALIDITY_DAYS_MAP: Record<string, number | null> = {
  permanent: null,
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

export type AuthRole = "SUPER_ADMIN" | "SQUAD_OPERATOR" | "PRODUCT_SCOPED" | "VIEWER";

export interface AuthenticatedSession {
  userId: string;
  email: string;
  displayName: string;
  role: AuthRole;
  allowedProducts: string[];
  aalLevel: string;
  sessionId: string;
}

export function normalizeEmail(raw: unknown): string {
  return String(raw || "").trim().toLowerCase();
}

export function isSyntheticAccount(email: string): boolean {
  return /^(wa_|aluno_|bot_)/.test(email) || email.endsWith(".internal");
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return bytesToHex(new Uint8Array(buf));
}

export async function hashPasswordPBKDF2(password: string): Promise<string> {
  if (!password || password.length > 256) {
    throw new Error("Senha inválida.");
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

export async function verifyPasswordPBKDF2(password: string, stored: string): Promise<boolean> {
  if (!password || password.length > 256 || !stored || !stored.startsWith("pbkdf2_sha256$")) {
    return false;
  }
  const parts = stored.split("$");
  if (parts.length !== 4) return false;
  const iterations = parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 1_000_000) return false;
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (salt.length < 16 || expected.length < 16) return false;

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    keyMaterial,
    expected.length * 8
  );
  return timingSafeEqualBytes(new Uint8Array(derived), expected);
}

export function randomToken(prefix = "sls_", byteLen = 32): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return `${prefix}${bytesToHex(bytes)}`;
}

export function getCookieValue(request: Request, name: string): string | null {
  const raw = request.headers.get("Cookie") || "";
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export function buildSessionCookie(token: string, maxAgeSeconds = SESSION_TTL_HOURS * 3600): string {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSeconds}`;
}

export function buildClearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get("CF-Connecting-IP") ||
    (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
    "unknown"
  );
}

export async function appendWormEvent(
  db: any,
  eventType: string,
  actorEmail: string,
  targetEmail: string | null,
  detail: Record<string, unknown> = {}
): Promise<void> {
  const createdAt = new Date().toISOString();
  const detailJson = JSON.stringify(detail);
  const prevRow = await db.prepare("SELECT entry_hash FROM auth_audit_worm ORDER BY id DESC LIMIT 1").first();
  const prevHash = prevRow?.entry_hash || "GENESIS";
  const entryHash = await sha256Hex(`${prevHash}|${eventType}|${actorEmail}|${targetEmail || ""}|${detailJson}|${createdAt}`);
  await db
    .prepare(
      "INSERT INTO auth_audit_worm (event_type, actor_email, target_email, detail_json, prev_hash, entry_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(eventType, actorEmail, targetEmail, detailJson, prevHash, entryHash, createdAt)
    .run();
}

export async function checkRateLimit(db: any, email: string, ip: string): Promise<{ locked: boolean; retryAfter: number }> {
  const now = Date.now();
  for (const bucketKey of [`email:${email}`, `ip:${ip}`]) {
    const row = await db
      .prepare("SELECT failures, window_start, locked_until FROM auth_rate_limits WHERE bucket_key = ?")
      .bind(bucketKey)
      .first();
    if (row?.locked_until) {
      const lockMs = Date.parse(row.locked_until);
      if (!Number.isNaN(lockMs) && lockMs > now) {
        return { locked: true, retryAfter: Math.max(1, Math.ceil((lockMs - now) / 1000)) };
      }
    }
  }
  return { locked: false, retryAfter: 0 };
}

export async function recordRateFailure(db: any, email: string, ip: string): Promise<boolean> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  let triggeredLock = false;

  for (const bucketKey of [`email:${email}`, `ip:${ip}`]) {
    const row = await db
      .prepare("SELECT failures, window_start, locked_until FROM auth_rate_limits WHERE bucket_key = ?")
      .bind(bucketKey)
      .first();

    let failures = 1;
    let windowStart = nowIso;
    if (row?.window_start && now - Date.parse(row.window_start) < RATE_LIMIT_WINDOW_MS) {
      failures = Number(row.failures || 0) + 1;
      windowStart = row.window_start;
    }

    let lockedUntil: string | null = null;
    if (failures >= RATE_LIMIT_MAX_FAILURES) {
      lockedUntil = new Date(now + RATE_LIMIT_LOCK_SECONDS * 1000).toISOString();
      triggeredLock = true;
    }

    await db
      .prepare(
        "INSERT INTO auth_rate_limits (bucket_key, failures, window_start, locked_until) VALUES (?, ?, ?, ?) ON CONFLICT(bucket_key) DO UPDATE SET failures = excluded.failures, window_start = excluded.window_start, locked_until = excluded.locked_until"
      )
      .bind(bucketKey, failures, windowStart, lockedUntil)
      .run();
  }
  return triggeredLock;
}

export async function clearRateLimit(db: any, email: string): Promise<void> {
  await db.prepare("DELETE FROM auth_rate_limits WHERE bucket_key = ?").bind(`email:${email}`).run();
}

export async function lookupSessionFromRequest(request: Request, db: any): Promise<AuthenticatedSession | null> {
  if (!db) return null;
  let token = getCookieValue(request, SESSION_COOKIE_NAME);
  if (!token) {
    const auth = request.headers.get("Authorization") || "";
    if (auth.startsWith("Bearer sls_")) {
      token = auth.slice(7).trim();
    }
  }
  if (!token || token.length < 20 || token.length > 256) return null;

  const tokenHash = await sha256Hex(token);
  const nowIso = new Date().toISOString();
  const row = await db
    .prepare(
      `SELECT s.id AS session_id, s.aal_level, s.expires_at AS session_expires_at, s.revoked_at, s.created_at AS session_created_at,
              u.id AS user_id, u.email, u.display_name, u.status, u.role, u.allowed_products_json, u.expires_at AS user_expires_at, u.sessions_revoked_before
       FROM auth_sessions s
       JOIN auth_users u ON u.id = s.user_id
       WHERE s.token_sha256 = ?`
    )
    .bind(tokenHash)
    .first();

  if (!row) return null;
  if (row.revoked_at) return null;
  if (row.session_expires_at <= nowIso) return null;
  if (row.status !== "APPROVED") return null;
  if (row.user_expires_at && row.user_expires_at <= nowIso) return null;
  if (row.sessions_revoked_before && row.session_created_at <= row.sessions_revoked_before) return null;

  let allowedProducts: string[] = [];
  try {
    allowedProducts = JSON.parse(row.allowed_products_json || "[]");
  } catch {
    allowedProducts = [];
  }

  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role as AuthRole,
    allowedProducts,
    aalLevel: row.aal_level || "AAL1",
    sessionId: row.session_id,
  };
}
