/**
 * ShapeLab Cockpit Edge — Multi-Account GitHub Connections & cleudsonx Owner Grants
 * Zero-Trust:
 * - Default target is the logged-in user's own GitHub account (token encrypted with AES-256-GCM).
 * - Using MASTER owner (cleudsonx) by non-admin requires an APPROVED, unexpired grant with quota.
 * - Fails closed if TOKEN_ENCRYPTION_KEY is missing (never stores plaintext tokens or static keys).
 */

import { authorizeRequestAsync, type AuthSuccess, type Env } from "./access-guard";
import { MASTER_ADMIN_EMAIL, appendWormEvent, getCookieValue, randomToken } from "./auth";
import { ghFetch } from "./github-client";
import { notifyAdminWhatsApp } from "./notify";

const OAUTH_STATE_COOKIE = "shapelab_gh_oauth_state";

const VALIDITY_HOURS: Record<string, number> = {
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
};

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function importKek(env: Env): Promise<CryptoKey> {
  const rawKey = (env as any).TOKEN_ENCRYPTION_KEY || "";
  if (!rawKey) {
    throw new Error("TOKEN_ENCRYPTION_KEY não configurada (fail-closed).");
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawKey));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptTokenAtRest(plaintext: string, env: Env): Promise<string> {
  const key = await importKek(env);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));
  const combined = new Uint8Array(iv.length + ct.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ct), iv.length);
  return bytesToB64(combined);
}

export async function decryptTokenAtRest(encoded: string, env: Env): Promise<string> {
  const key = await importKek(env);
  const combined = b64ToBytes(encoded);
  if (combined.length <= 12) throw new Error("Ciphertext inválido.");
  const iv = combined.slice(0, 12);
  const ct = combined.slice(12);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(pt);
}

async function resolveUserIdByEmail(db: any, email: string): Promise<string | null> {
  const row = await db.prepare("SELECT id FROM auth_users WHERE email = ?").bind(email).first();
  return row?.id || null;
}

export async function resolveGithubExecutionContext(
  auth: AuthSuccess,
  env: Env,
  targetMode: "personal" | "master",
  requestedRepo: string
): Promise<
  | { ok: true; owner: string; token: string; via: string; grantId?: string }
  | { ok: false; status: number; error: string }
> {
  const masterOwner = env.GITHUB_OWNER || "cleudsonx";
  const db = env.AUTH_DB;

  // SUPER_ADMIN always uses master account directly
  if (auth.role === "SUPER_ADMIN") {
    if (!env.GITHUB_TOKEN) {
      return { ok: false, status: 500, error: "Secret GITHUB_TOKEN não configurada no Worker." };
    }
    return { ok: true, owner: masterOwner, token: env.GITHUB_TOKEN, via: "SUPER_ADMIN" };
  }

  // Non-admin targeting master owner -> requires APPROVED, unexpired grant with quota
  if (targetMode === "master") {
    if (!db) return { ok: false, status: 503, error: "AUTH_DB indisponível." };
    const nowIso = new Date().toISOString();
    const grant = await db
      .prepare(
        `SELECT id, max_repos, used_count, requested_repo, expires_at
         FROM github_owner_grants
         WHERE user_email = ? AND target_owner = ? AND status = 'APPROVED'
           AND used_count < max_repos
           AND (expires_at IS NULL OR expires_at > ?)
         ORDER BY created_at DESC LIMIT 1`
      )
      .bind(auth.actor, masterOwner, nowIso)
      .first();

    if (!grant) {
      await appendWormEvent(db, "MASTER_GRANT_DENIED", auth.actor, masterOwner, { repo: requestedRepo });
      return {
        ok: false,
        status: 403,
        error: `Autorização prévia obrigatória de ${MASTER_ADMIN_EMAIL} para criar repositórios na conta '${masterOwner}'.`,
      };
    }

    if (grant.requested_repo && grant.requested_repo !== requestedRepo) {
      return {
        ok: false,
        status: 403,
        error: `Seu grant autoriza apenas o repositório '${grant.requested_repo}'.`,
      };
    }

    // Atomic quota increment (prevents race conditions)
    const upd = await db
      .prepare("UPDATE github_owner_grants SET used_count = used_count + 1 WHERE id = ? AND used_count < max_repos")
      .bind(grant.id)
      .run();
    if (!upd?.meta?.changes) {
      return { ok: false, status: 403, error: "Cota do grant esgotada. Solicite nova autorização ao admin." };
    }

    if (!env.GITHUB_TOKEN) {
      return { ok: false, status: 500, error: "Secret GITHUB_TOKEN não configurada no Worker." };
    }
    return { ok: true, owner: masterOwner, token: env.GITHUB_TOKEN, via: `grant:${grant.id}`, grantId: grant.id };
  }

  // Default: user's own GitHub account (AES-256-GCM encrypted token)
  if (!db) return { ok: false, status: 503, error: "AUTH_DB indisponível." };
  const userId = await resolveUserIdByEmail(db, auth.actor);
  if (!userId) return { ok: false, status: 403, error: "Usuário não encontrado para vínculo GitHub." };

  const conn = await db
    .prepare("SELECT github_login, token_ciphertext FROM user_github_connections WHERE user_id = ? AND revoked_at IS NULL")
    .bind(userId)
    .first();

  if (!conn) {
    return {
      ok: false,
      status: 412,
      error: "Conecte sua própria conta GitHub (Fine-Grained PAT) ou solicite autorização para usar a conta cleudsonx.",
    };
  }

  const userToken = await decryptTokenAtRest(conn.token_ciphertext, env);
  return { ok: true, owner: conn.github_login, token: userToken, via: `personal:${conn.github_login}` };
}

export async function handleGithubAccountRoute(request: Request, url: URL, env: Env): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/github/")) return null;

  const db = env.AUTH_DB;
  if (!db) return Response.json({ success: false, error: "AUTH_DB não configurado." }, { status: 503 });

  const auth = await authorizeRequestAsync(request, env);
  if (!auth.ok) return auth.response;

  const masterOwner = env.GITHUB_OWNER || "cleudsonx";

  // GET /api/github/connection
  if (url.pathname === "/api/github/connection" && request.method === "GET") {
    if (auth.role === "SUPER_ADMIN") {
      return Response.json({
        success: true,
        isMasterAdmin: true,
        githubLogin: masterOwner,
        authType: "master-secret",
        connected: Boolean(env.GITHUB_TOKEN),
      });
    }
    const userId = await resolveUserIdByEmail(db, auth.actor);
    const conn = userId
      ? await db
          .prepare("SELECT github_login, auth_type, connected_at FROM user_github_connections WHERE user_id = ? AND revoked_at IS NULL")
          .bind(userId)
          .first()
      : null;
    const nowIso = new Date().toISOString();
    const activeGrant = await db
      .prepare(
        "SELECT id, max_repos, used_count, requested_repo, expires_at FROM github_owner_grants WHERE user_email = ? AND status = 'APPROVED' AND used_count < max_repos AND (expires_at IS NULL OR expires_at > ?) LIMIT 1"
      )
      .bind(auth.actor, nowIso)
      .first();

    return Response.json({
      success: true,
      isMasterAdmin: false,
      connected: Boolean(conn),
      githubLogin: conn?.github_login || null,
      authType: conn?.auth_type || null,
      activeGrant: activeGrant || null,
    });
  }

  // GET /api/github/oauth/start (1-Click GitHub OAuth App redirect with anti-CSRF state cookie)
  if (url.pathname === "/api/github/oauth/start" && request.method === "GET") {
    const clientId = ((env as any).GITHUB_OAUTH_CLIENT_ID || "").trim();
    if (!clientId) {
      return Response.json(
        { success: false, error: "GITHUB_OAUTH_CLIENT_ID não configurado ainda no Worker. Use Fine-Grained PAT ou conclua o cadastro do OAuth App." },
        { status: 503 }
      );
    }
    const stateVal = randomToken("st_", 16);
    const redirectUri = `${url.origin}/api/github/oauth/callback`;
    const authUrl = new URL("https://github.com/login/oauth/authorize");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("scope", "repo");
    authUrl.searchParams.set("state", stateVal);

    return new Response(null, {
      status: 302,
      headers: {
        Location: authUrl.toString(),
        "Set-Cookie": `${OAUTH_STATE_COOKIE}=${encodeURIComponent(stateVal)}; Path=/api/github/oauth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      },
    });
  }

  // GET /api/github/oauth/callback (verifies state, exchanges code, encrypts token AES-256-GCM)
  if (url.pathname === "/api/github/oauth/callback" && request.method === "GET") {
    const clientId = ((env as any).GITHUB_OAUTH_CLIENT_ID || "").trim();
    const clientSecret = ((env as any).GITHUB_OAUTH_CLIENT_SECRET || "").trim();
    const code = url.searchParams.get("code") || "";
    const stateParam = url.searchParams.get("state") || "";
    const stateCookie = getCookieValue(request, OAUTH_STATE_COOKIE) || "";

    if (!clientId || !clientSecret) {
      return Response.redirect(`${url.origin}/?github_oauth_error=missing_app_config`, 302);
    }
    if (!code || !stateParam || !stateCookie || stateParam !== stateCookie) {
      return Response.redirect(`${url.origin}/?github_oauth_error=invalid_state`, 302);
    }

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${url.origin}/api/github/oauth/callback`,
      }),
    });
    const tokenJson: any = await tokenRes.json().catch(() => ({}));
    const accessToken = String(tokenJson?.access_token || "").trim();
    if (!accessToken) {
      return Response.redirect(`${url.origin}/?github_oauth_error=token_exchange_failed`, 302);
    }

    const ghUser = await ghFetch("/user", accessToken);
    if (!ghUser.ok || !ghUser.data?.login) {
      return Response.redirect(`${url.origin}/?github_oauth_error=user_lookup_failed`, 302);
    }

    const userId = await resolveUserIdByEmail(db, auth.actor);
    if (!userId) {
      return Response.redirect(`${url.origin}/?github_oauth_error=user_not_found`, 302);
    }

    const cipher = await encryptTokenAtRest(accessToken, env);
    await db
      .prepare(
        `INSERT INTO user_github_connections (user_id, github_login, auth_type, token_ciphertext, connected_at, revoked_at)
         VALUES (?, ?, 'oauth', ?, ?, NULL)
         ON CONFLICT(user_id) DO UPDATE SET github_login = excluded.github_login, auth_type = 'oauth', token_ciphertext = excluded.token_ciphertext, connected_at = excluded.connected_at, revoked_at = NULL`
      )
      .bind(userId, ghUser.data.login, cipher, new Date().toISOString())
      .run();

    await appendWormEvent(db, "GITHUB_CONNECTED", auth.actor, ghUser.data.login, { authType: "oauth" });
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${url.origin}/?github_connected=1&login=${encodeURIComponent(ghUser.data.login)}`,
        "Set-Cookie": `${OAUTH_STATE_COOKIE}=; Path=/api/github/oauth; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
      },
    });
  }

  // POST /api/github/connection/pat
  if (url.pathname === "/api/github/connection/pat" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Record<string, any>;
    const pat = String(body.token || "").trim();
    if (!pat || pat.length < 20 || pat.length > 256) {
      return Response.json({ success: false, error: "Token GitHub inválido." }, { status: 400 });
    }
    const ghUser = await ghFetch("/user", pat);
    if (!ghUser.ok || !ghUser.data?.login) {
      return Response.json({ success: false, error: "Token rejeitado pelo GitHub." }, { status: 400 });
    }
    const userId = await resolveUserIdByEmail(db, auth.actor);
    if (!userId) return Response.json({ success: false, error: "Conta não encontrada no D1." }, { status: 400 });

    const cipher = await encryptTokenAtRest(pat, env);
    const nowIso = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO user_github_connections (user_id, github_login, auth_type, token_ciphertext, connected_at, revoked_at)
         VALUES (?, ?, 'fine_grained_pat', ?, ?, NULL)
         ON CONFLICT(user_id) DO UPDATE SET github_login = excluded.github_login, auth_type = excluded.auth_type, token_ciphertext = excluded.token_ciphertext, connected_at = excluded.connected_at, revoked_at = NULL`
      )
      .bind(userId, ghUser.data.login, cipher, nowIso)
      .run();

    await appendWormEvent(db, "GITHUB_CONNECTED", auth.actor, ghUser.data.login, { authType: "fine_grained_pat" });
    return Response.json({ success: true, githubLogin: ghUser.data.login, authType: "fine_grained_pat" });
  }

  // DELETE /api/github/connection
  if (url.pathname === "/api/github/connection" && request.method === "DELETE") {
    const userId = await resolveUserIdByEmail(db, auth.actor);
    if (userId) {
      await db
        .prepare("UPDATE user_github_connections SET revoked_at = ?, token_ciphertext = '' WHERE user_id = ?")
        .bind(new Date().toISOString(), userId)
        .run();
      await appendWormEvent(db, "GITHUB_DISCONNECTED", auth.actor, null, {});
    }
    return Response.json({ success: true });
  }

  // POST /api/github/grants/request
  if (url.pathname === "/api/github/grants/request" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Record<string, any>;
    const repo = body.requestedRepo ? String(body.requestedRepo).trim().toLowerCase().slice(0, 100) : null;
    const reason = String(body.reason || "").trim().slice(0, 400);
    const userId = await resolveUserIdByEmail(db, auth.actor);
    if (!userId) return Response.json({ success: false, error: "Conta não encontrada no D1." }, { status: 400 });

    const grantId = randomToken("grt_", 8);
    await db
      .prepare(
        `INSERT INTO github_owner_grants (id, user_id, user_email, target_owner, requested_repo, reason, status, max_repos, used_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 1, 0, ?)`
      )
      .bind(grantId, userId, auth.actor, masterOwner, repo, reason, new Date().toISOString())
      .run();

    await appendWormEvent(db, "GRANT_REQUESTED", auth.actor, masterOwner, { grantId, repo });
    await notifyAdminWhatsApp(env, {
      event: "GITHUB_GRANT_REQUESTED",
      title: "Pedido de Uso da Conta cleudsonx",
      actorEmail: auth.actor,
      detail: `Repo: ${masterOwner}/${repo || "*"}${reason ? " — " + reason : ""}`,
      actionUrl: `${url.origin}/`,
    });
    return Response.json({ success: true, grantId, status: "PENDING" }, { status: 202 });
  }

  // Admin-only grant routes
  if (url.pathname.startsWith("/api/github/admin/")) {
    if (auth.role !== "SUPER_ADMIN") {
      return Response.json({ success: false, error: `Exclusivo de ${MASTER_ADMIN_EMAIL}.` }, { status: 403 });
    }

    if (url.pathname === "/api/github/admin/grants" && request.method === "GET") {
      const res = await db
        .prepare("SELECT * FROM github_owner_grants ORDER BY created_at DESC LIMIT 100")
        .all();
      const rows = res?.results || [];
      return Response.json({
        success: true,
        pending: rows.filter((r: any) => r.status === "PENDING"),
        active: rows.filter((r: any) => r.status === "APPROVED"),
        other: rows.filter((r: any) => r.status !== "PENDING" && r.status !== "APPROVED"),
      });
    }

    if (url.pathname === "/api/github/admin/grants/review" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as Record<string, any>;
      const grantId = String(body.grantId || "").trim();
      const action = String(body.action || "").toLowerCase(); // approve | reject | revoke
      if (!grantId || !["approve", "reject", "revoke"].includes(action)) {
        return Response.json({ success: false, error: "Parâmetros inválidos." }, { status: 400 });
      }
      const g = await db.prepare("SELECT * FROM github_owner_grants WHERE id = ?").bind(grantId).first();
      if (!g) return Response.json({ success: false, error: "Grant não encontrado." }, { status: 404 });

      const nowIso = new Date().toISOString();
      if (action === "approve") {
        const maxRepos = Math.min(Math.max(Number(body.maxRepos) || 1, 1), 10);
        const hours = VALIDITY_HOURS[String(body.validity || "7d")] || 24 * 7;
        const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
        await db
          .prepare(
            "UPDATE github_owner_grants SET status = 'APPROVED', max_repos = ?, expires_at = ?, approved_by = ?, approved_at = ? WHERE id = ?"
          )
          .bind(maxRepos, expiresAt, auth.actor, nowIso, grantId)
          .run();
        await appendWormEvent(db, "GRANT_APPROVED", auth.actor, g.user_email, { grantId, maxRepos, expiresAt });
        return Response.json({ success: true, status: "APPROVED", maxRepos, expiresAt });
      }

      const nextStatus = action === "reject" ? "REJECTED" : "REVOKED";
      await db.prepare("UPDATE github_owner_grants SET status = ? WHERE id = ?").bind(nextStatus, grantId).run();
      await appendWormEvent(db, `GRANT_${nextStatus}`, auth.actor, g.user_email, { grantId });
      return Response.json({ success: true, status: nextStatus });
    }
  }

  return Response.json({ success: false, error: "Rota GitHub não encontrada." }, { status: 404 });
}
