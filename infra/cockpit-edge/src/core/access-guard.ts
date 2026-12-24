/**
 * Fail-Closed Zero-Trust Guard for ShapeLab Cockpit Edge
 * Accepts:
 *   1. Authenticated D1 session cookie / Bearer sls_ token
 *   2. Cryptographically verified Cloudflare Access JWT (Cf-Access-Jwt-Assertion via JWKS RS256)
 *   3. Constant-time Bearer admin token (COCKPIT_ADMIN_TOKEN Secret)
 */

import { lookupSessionFromRequest, type AuthRole } from "./auth";

export interface Env {
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  AUTH_DB?: any;
  GITHUB_OWNER?: string;
  BRAIN_REPO?: string;
  GITHUB_TOKEN?: string;
  COCKPIT_ADMIN_TOKEN?: string;
  REQUIRE_ACCESS_AUTH?: string;
  ALLOWED_ACCESS_EMAILS?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  APP_PUBLIC_URL?: string;
  GROWTH_CORE_URL?: string;
  GROWTH_CORE_SENTINEL_SECRET?: string;
  AUTO_SYNC_ENABLED?: string;
}

export interface AuthSuccess {
  ok: true;
  actor: string;
  role: AuthRole;
  authMethod: "session-d1" | "cf-access" | "bearer-admin" | "local-dev";
  allowedProducts?: string[];
  sessionId?: string;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtPart<T = Record<string, any>>(part: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(part);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

interface JwksCacheEntry {
  expiresAt: number;
  keys: Array<JsonWebKey & { kid?: string }>;
}

const jwksCache = new Map<string, JwksCacheEntry>();
const JWKS_TTL_MS = 60 * 60 * 1000; // 1 hour

async function fetchAccessJwks(teamDomain: string): Promise<Array<JsonWebKey & { kid?: string }>> {
  const normalized = teamDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const now = Date.now();
  const cached = jwksCache.get(normalized);
  if (cached && cached.expiresAt > now) {
    return cached.keys;
  }
  const res = await fetch(`https://${normalized}/cdn-cgi/access/certs`, {
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    throw new Error(`JWKS fetch failed: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache.set(normalized, { expiresAt: now + JWKS_TTL_MS, keys });
  return keys;
}

export async function verifyCloudflareAccessJwt(
  token: string,
  teamDomain: string,
  expectedAud?: string,
  overrideKeys?: Array<JsonWebKey & { kid?: string }>
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, error: "Malformed Access JWT" };
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeJwtPart<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeJwtPart<{
    email?: string;
    exp?: number;
    nbf?: number;
    iss?: string;
    aud?: string | string[];
  }>(payloadB64);

  if (!header || !payload || header.alg !== "RS256") {
    return { ok: false, error: "Unsupported Access JWT header" };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    return { ok: false, error: "Access JWT expired" };
  }
  if (typeof payload.nbf === "number" && payload.nbf > nowSec + 30) {
    return { ok: false, error: "Access JWT not yet valid" };
  }

  const normalizedDomain = teamDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  if (payload.iss && payload.iss.replace(/\/+$/, "") !== `https://${normalizedDomain}`) {
    return { ok: false, error: "Invalid Access JWT issuer" };
  }

  if (expectedAud) {
    const audList = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
    if (!audList.includes(expectedAud)) {
      return { ok: false, error: "Invalid Access JWT audience" };
    }
  }

  const keys = overrideKeys ?? (await fetchAccessJwks(normalizedDomain));
  const candidateKeys = header.kid ? keys.filter((k) => !k.kid || k.kid === header.kid) : keys;
  const signedBytes = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sigBytes = base64UrlToUint8Array(sigB64);

  let verified = false;
  for (const jwk of candidateKeys) {
    try {
      const cryptoKey = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"]
      );
      if (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cryptoKey, sigBytes, signedBytes)) {
        verified = true;
        break;
      }
    } catch {
      continue;
    }
  }

  if (!verified) {
    return { ok: false, error: "Invalid Access JWT signature" };
  }

  const email = String(payload.email || "").trim().toLowerCase();
  if (!email) {
    return { ok: false, error: "Access JWT missing email claim" };
  }

  return { ok: true, email };
}

export function authorizeRequest(request: Request, env: Env): AuthSuccess | { ok: false; response: Response } {
  if (env.REQUIRE_ACCESS_AUTH === "false") {
    return { ok: true, actor: "local-dev", role: "SUPER_ADMIN", authMethod: "local-dev" };
  }

  // Bearer admin token fallback (for API/CLI break-glass calls)
  const auth = request.headers.get("Authorization") || "";
  if (auth.startsWith("Bearer ") && !auth.startsWith("Bearer sls_") && env.COCKPIT_ADMIN_TOKEN) {
    const token = auth.slice(7).trim();
    if (token && timingSafeEqualStr(token, env.COCKPIT_ADMIN_TOKEN)) {
      return { ok: true, actor: "cleudsonx@gmail.com", role: "SUPER_ADMIN", authMethod: "bearer-admin" };
    }
    return {
      ok: false,
      response: Response.json({ success: false, error: "Forbidden: Invalid Bearer token" }, { status: 403 }),
    };
  }

  return {
    ok: false,
    response: Response.json(
      {
        success: false,
        error: "Unauthorized: Autentique-se com E-mail/Senha, Cloudflare Access verificado ou Bearer COCKPIT_ADMIN_TOKEN.",
      },
      { status: 401 }
    ),
  };
}

export async function authorizeRequestAsync(request: Request, env: Env): Promise<AuthSuccess | { ok: false; response: Response }> {
  // 1. Prefer D1 session cookie / Bearer sls_ token first
  if (env.AUTH_DB) {
    const sess = await lookupSessionFromRequest(request, env.AUTH_DB);
    if (sess) {
      return {
        ok: true,
        actor: sess.email,
        role: sess.role,
        authMethod: "session-d1",
        allowedProducts: sess.allowedProducts,
        sessionId: sess.sessionId,
      };
    }
  }

  if (env.REQUIRE_ACCESS_AUTH === "false") {
    return { ok: true, actor: "local-dev", role: "SUPER_ADMIN", authMethod: "local-dev" };
  }

  // 2. Cryptographically verify Cloudflare Access JWT (fail-closed if CF_ACCESS_TEAM_DOMAIN is unset)
  const cfJwt = request.headers.get("Cf-Access-Jwt-Assertion") || "";
  if (cfJwt) {
    const teamDomain = (env.CF_ACCESS_TEAM_DOMAIN || "").trim();
    if (!teamDomain) {
      return {
        ok: false,
        response: Response.json(
          { success: false, error: "Forbidden: CF_ACCESS_TEAM_DOMAIN not configured for JWT verification" },
          { status: 403 }
        ),
      };
    }
    try {
      const verified = await verifyCloudflareAccessJwt(cfJwt, teamDomain, env.CF_ACCESS_AUD);
      if (!verified.ok) {
        return {
          ok: false,
          response: Response.json({ success: false, error: `Forbidden: ${verified.error}` }, { status: 403 }),
        };
      }
      const cfEmail = verified.email;
      if (env.ALLOWED_ACCESS_EMAILS) {
        const allowed = env.ALLOWED_ACCESS_EMAILS.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
        if (allowed.length > 0 && !allowed.includes(cfEmail)) {
          return {
            ok: false,
            response: Response.json({ success: false, error: "Forbidden: Email not in ALLOWED_ACCESS_EMAILS" }, { status: 403 }),
          };
        }
      }
      return {
        ok: true,
        actor: cfEmail,
        role: cfEmail === "cleudsonx@gmail.com" ? "SUPER_ADMIN" : "SQUAD_OPERATOR",
        authMethod: "cf-access",
      };
    } catch {
      return {
        ok: false,
        response: Response.json({ success: false, error: "Forbidden: Unable to verify Access JWT" }, { status: 403 }),
      };
    }
  }

  // 3. Bearer admin token fallback
  return authorizeRequest(request, env);
}
