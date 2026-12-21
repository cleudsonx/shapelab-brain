/**
 * Fail-Closed Zero-Trust Guard for ShapeLab Cockpit Edge
 * Accepts Cloudflare Access Zero-Trust headers (Cf-Access-Jwt-Assertion + Cf-Access-Authenticated-User-Email)
 * or constant-time Bearer token (COCKPIT_ADMIN_TOKEN Secret).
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
  APP_PUBLIC_URL?: string;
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

export function authorizeRequest(request: Request, env: Env): AuthSuccess | { ok: false; response: Response } {
  if (env.REQUIRE_ACCESS_AUTH === "false") {
    return { ok: true, actor: "local-dev", role: "SUPER_ADMIN", authMethod: "local-dev" };
  }

  // 1. Cloudflare Access Zero-Trust headers (validated at Cloudflare Edge before reaching Worker)
  const cfJwt = request.headers.get("Cf-Access-Jwt-Assertion") || "";
  const cfEmail = (request.headers.get("Cf-Access-Authenticated-User-Email") || "").trim().toLowerCase();
  if (cfJwt.split(".").length === 3 && cfEmail) {
    if (env.ALLOWED_ACCESS_EMAILS) {
      const allowed = env.ALLOWED_ACCESS_EMAILS.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (allowed.length > 0 && !allowed.includes(cfEmail)) {
        return {
          ok: false,
          response: Response.json({ success: false, error: "Forbidden: Email not in ALLOWED_ACCESS_EMAILS" }, { status: 403 }),
        };
      }
    }
    return { ok: true, actor: cfEmail, role: cfEmail === "cleudsonx@gmail.com" ? "SUPER_ADMIN" : "SQUAD_OPERATOR", authMethod: "cf-access" };
  }

  // 2. Bearer admin token fallback (for API/CLI break-glass calls)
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
        error: "Unauthorized: Autentique-se com E-mail/Senha, Cloudflare Access ou Bearer COCKPIT_ADMIN_TOKEN.",
      },
      { status: 401 }
    ),
  };
}

export async function authorizeRequestAsync(request: Request, env: Env): Promise<AuthSuccess | { ok: false; response: Response }> {
  // Prefer D1 session cookie / Bearer sls_ token first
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
  return authorizeRequest(request, env);
}
