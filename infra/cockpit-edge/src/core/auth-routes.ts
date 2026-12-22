/**
 * ShapeLab Cockpit Edge — Auth HTTP Route Handlers (/api/auth/*)
 */

import { authorizeRequestAsync, type Env } from "./access-guard";
import {
  ALLOWED_ROLES,
  MASTER_ADMIN_EMAIL,
  SESSION_TTL_HOURS,
  VALIDITY_DAYS_MAP,
  appendWormEvent,
  buildClearSessionCookie,
  buildSessionCookie,
  checkRateLimit,
  clearRateLimit,
  getClientIp,
  hashPasswordPBKDF2,
  isSyntheticAccount,
  normalizeEmail,
  randomToken,
  recordRateFailure,
  sha256Hex,
  verifyPasswordPBKDF2,
} from "./auth";
import { notifyAdminWhatsApp } from "./notify";

const UNIFORM_401 = "Credenciais inválidas ou acesso não autorizado.";

export async function handleAuthRoute(request: Request, url: URL, env: Env): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/auth/")) return null;

  const db = env.AUTH_DB;
  if (!db) {
    return Response.json(
      { success: false, error: "AUTH_DB (Cloudflare D1) não configurado neste ambiente." },
      { status: 503 }
    );
  }

  // GET /api/auth/me
  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const auth = await authorizeRequestAsync(request, env);
    if (!auth.ok) return auth.response;
    return Response.json({
      success: true,
      user: {
        email: auth.actor,
        role: auth.role,
        authMethod: auth.authMethod,
        allowedProducts: auth.allowedProducts || ["*"],
        isMasterAdmin: auth.role === "SUPER_ADMIN",
      },
    });
  }

  // POST /api/auth/logout
  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    const auth = await authorizeRequestAsync(request, env);
    if (auth.ok && auth.sessionId) {
      await db
        .prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = ?")
        .bind(new Date().toISOString(), auth.sessionId)
        .run();
      await appendWormEvent(db, "SESSION_REVOKED", auth.actor, auth.actor, { reason: "logout" });
    }
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": buildClearSessionCookie(),
      },
    });
  }

  // POST /api/auth/register
  if (url.pathname === "/api/auth/register" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Record<string, any>;
    const email = normalizeEmail(body.email);
    const name = String(body.name || "").trim().slice(0, 120);
    const password = String(body.password || "");
    const profile = String(body.profile || "Operações / Produto").trim().slice(0, 80);
    const justification = String(body.justification || "").trim().slice(0, 500);
    const requestedProducts = Array.isArray(body.products)
      ? body.products.map((p: any) => String(p).trim()).filter(Boolean).slice(0, 20)
      : ["Todos (Frota)"];

    if (!email || !email.includes("@") || !name) {
      return Response.json({ success: false, error: "Informe nome completo e e-mail válido." }, { status: 400 });
    }
    if (password.length < 10 || password.length > 256) {
      return Response.json({ success: false, error: "A senha deve ter entre 10 e 256 caracteres." }, { status: 400 });
    }

    if (isSyntheticAccount(email)) {
      await appendWormEvent(db, "SYNTHETIC_BLOCKED", email, null, { reason: "register_attempt" });
      return Response.json({ success: false, error: "Identificador sintético não permitido para credenciamento." }, { status: 403 });
    }

    const existing = await db.prepare("SELECT id, email FROM auth_users WHERE email = ?").bind(email).first();
    if (existing) {
      // Anti-takeover: never overwrite existing account password/role; return uniform 202
      await appendWormEvent(db, "ANTI_TAKEOVER_BLOCKED", email, email, { reason: "duplicate_register" });
      return Response.json(
        {
          success: true,
          status: "PENDING_APPROVAL",
          message: `Solicitação registrada. Caso seja elegível, aguarde validação de ${MASTER_ADMIN_EMAIL}.`,
        },
        { status: 202 }
      );
    }

    const passwordHash = await hashPasswordPBKDF2(password);
    const userId = randomToken("usr_", 12);
    const createdAt = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO auth_users (id, email, display_name, password_hash, status, role, requested_profile, justification, allowed_products_json, created_at)
         VALUES (?, ?, ?, ?, 'PENDING_APPROVAL', 'VIEWER', ?, ?, ?, ?)`
      )
      .bind(userId, email, name, passwordHash, profile, justification, JSON.stringify(requestedProducts), createdAt)
      .run();

    await appendWormEvent(db, "SIGNUP_REQUESTED", email, MASTER_ADMIN_EMAIL, { profile, products: requestedProducts });
    await notifyAdminWhatsApp(env, {
      event: "NEW_USER_PENDING",
      title: "Novo Credenciamento Pendente",
      actorEmail: email,
      detail: `${name} (${profile}) — ${requestedProducts.join(", ")}`,
      actionUrl: `${url.origin}/`,
    });

    return Response.json(
      {
        success: true,
        status: "PENDING_APPROVAL",
        message: `Solicitação enviada! Seu acesso só será liberado após validação de ${MASTER_ADMIN_EMAIL}.`,
      },
      { status: 202 }
    );
  }

  // POST /api/auth/login
  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as Record<string, any>;
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    const deviceId = String(request.headers.get("X-Device-Id") || body.deviceId || "web").slice(0, 80);
    const ip = getClientIp(request);

    if (!email || !password || password.length > 256) {
      return Response.json({ success: false, error: UNIFORM_401 }, { status: 401 });
    }

    const rl = await checkRateLimit(db, email, ip);
    if (rl.locked) {
      return new Response(
        JSON.stringify({ success: false, error: "Muitas tentativas. Tente novamente mais tarde." }),
        {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": String(rl.retryAfter) },
        }
      );
    }

    const user = await db
      .prepare(
        "SELECT id, email, display_name, password_hash, status, role, allowed_products_json, expires_at FROM auth_users WHERE email = ?"
      )
      .bind(email)
      .first();

    const validPwd = user ? await verifyPasswordPBKDF2(password, user.password_hash) : false;
    if (!user || !validPwd) {
      const triggered = await recordRateFailure(db, email, ip);
      await appendWormEvent(db, triggered ? "BRUTE_FORCE_LOCKOUT" : "LOGIN_FAILED", email, email, { ip });
      return Response.json({ success: false, error: UNIFORM_401 }, { status: 401 });
    }

    if (user.status === "PENDING_APPROVAL") {
      await appendWormEvent(db, "LOGIN_BLOCKED_PENDING", email, MASTER_ADMIN_EMAIL, { ip });
      return Response.json(
        {
          success: false,
          code: "PENDING_APPROVAL",
          error: `Seu credenciamento ainda aguarda validação de ${MASTER_ADMIN_EMAIL}.`,
        },
        { status: 403 }
      );
    }

    const nowIso = new Date().toISOString();
    if (user.status !== "APPROVED" || (user.expires_at && user.expires_at <= nowIso)) {
      await appendWormEvent(db, "LOGIN_FAILED", email, email, { ip, status: user.status });
      return Response.json({ success: false, error: UNIFORM_401 }, { status: 401 });
    }

    await clearRateLimit(db, email);

    const rawToken = randomToken("sls_", 32);
    const tokenHash = await sha256Hex(rawToken);
    const sessionId = randomToken("ses_", 12);
    const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 3600 * 1000).toISOString();

    await db
      .prepare(
        `INSERT INTO auth_sessions (id, user_id, token_sha256, device_id, aal_level, expires_at, created_at)
         VALUES (?, ?, ?, ?, 'AAL1', ?, ?)`
      )
      .bind(sessionId, user.id, tokenHash, deviceId, expiresAt, nowIso)
      .run();

    await appendWormEvent(db, "LOGIN_SUCCESS", email, email, { role: user.role, deviceId });

    let allowedProducts: string[] = [];
    try {
      allowedProducts = JSON.parse(user.allowed_products_json || "[]");
    } catch {
      allowedProducts = [];
    }

    return new Response(
      JSON.stringify({
        success: true,
        user: {
          email: user.email,
          displayName: user.display_name,
          role: user.role,
          allowedProducts,
          isMasterAdmin: user.role === "SUPER_ADMIN",
        },
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": buildSessionCookie(rawToken),
        },
      }
    );
  }

  // POST /api/auth/bootstrap-admin (Protected by COCKPIT_ADMIN_TOKEN; creates cleudsonx@gmail.com without hardcoded password)
  if (url.pathname === "/api/auth/bootstrap-admin" && request.method === "POST") {
    const auth = await authorizeRequestAsync(request, env);
    if (!auth.ok || auth.authMethod !== "bearer-admin") {
      return Response.json(
        { success: false, error: "Forbidden: Bootstrap exige Bearer COCKPIT_ADMIN_TOKEN." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, any>;
    const password = String(body.password || "");
    const displayName = String(body.displayName || "Cleudson (Founder)").trim().slice(0, 120);
    if (password.length < 10 || password.length > 256) {
      return Response.json({ success: false, error: "Senha deve ter entre 10 e 256 caracteres." }, { status: 400 });
    }

    const passwordHash = await hashPasswordPBKDF2(password);
    const nowIso = new Date().toISOString();
    const existing = await db.prepare("SELECT id FROM auth_users WHERE email = ?").bind(MASTER_ADMIN_EMAIL).first();

    if (existing) {
      await db
        .prepare(
          "UPDATE auth_users SET password_hash = ?, status = 'APPROVED', role = 'SUPER_ADMIN', allowed_products_json = '[\"*\"]', approved_by = ?, approved_at = ? WHERE email = ?"
        )
        .bind(passwordHash, MASTER_ADMIN_EMAIL, nowIso, MASTER_ADMIN_EMAIL)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO auth_users (id, email, display_name, password_hash, status, role, requested_profile, justification, allowed_products_json, approved_by, approved_at, created_at)
           VALUES (?, ?, ?, ?, 'APPROVED', 'SUPER_ADMIN', 'Founder', 'Master Admin bootstrap', '["*"]', ?, ?, ?)`
        )
        .bind(randomToken("usr_", 12), MASTER_ADMIN_EMAIL, displayName, passwordHash, MASTER_ADMIN_EMAIL, nowIso, nowIso)
        .run();
    }

    await appendWormEvent(db, "BOOTSTRAP_ADMIN", "bearer-admin", MASTER_ADMIN_EMAIL, { updated: Boolean(existing) });
    return Response.json({ success: true, email: MASTER_ADMIN_EMAIL, role: "SUPER_ADMIN", status: "APPROVED" });
  }

  // Admin-only routes below
  if (url.pathname.startsWith("/api/auth/admin/")) {
    const auth = await authorizeRequestAsync(request, env);
    if (!auth.ok) return auth.response;
    if (auth.role !== "SUPER_ADMIN") {
      return Response.json(
        { success: false, error: `Forbidden: Exclusivo do SUPER_ADMIN (${MASTER_ADMIN_EMAIL}).` },
        { status: 403 }
      );
    }

    if (url.pathname === "/api/auth/admin/users" && request.method === "GET") {
      const usersRes = await db
        .prepare(
          `SELECT id, email, display_name, status, role, requested_profile, justification, allowed_products_json, expires_at, approved_by, approved_at, created_at
           FROM auth_users ORDER BY created_at DESC LIMIT 200`
        )
        .all();
      const wormRes = await db
        .prepare(
          "SELECT id, event_type, actor_email, target_email, detail_json, entry_hash, created_at FROM auth_audit_worm ORDER BY id DESC LIMIT 50"
        )
        .all();

      const allUsers = (usersRes?.results || []).map((u: any) => ({
        ...u,
        allowedProducts: (() => {
          try { return JSON.parse(u.allowed_products_json || "[]"); } catch { return []; }
        })(),
      }));

      return Response.json({
        success: true,
        pending: allUsers.filter((u: any) => u.status === "PENDING_APPROVAL"),
        active: allUsers.filter((u: any) => u.status === "APPROVED"),
        other: allUsers.filter((u: any) => u.status !== "PENDING_APPROVAL" && u.status !== "APPROVED"),
        worm: wormRes?.results || [],
      });
    }

    if (url.pathname === "/api/auth/admin/review" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as Record<string, any>;
      const targetId = String(body.userId || "").trim();
      const action = String(body.action || "").toLowerCase(); // approve | reject | revoke
      const requestedRole = String(body.role || "VIEWER").toUpperCase();
      const validityKey = String(body.validity || "permanent").toLowerCase();

      if (!targetId || !["approve", "reject", "revoke"].includes(action)) {
        return Response.json({ success: false, error: "Parâmetros inválidos." }, { status: 400 });
      }

      const target = await db.prepare("SELECT id, email, role FROM auth_users WHERE id = ?").bind(targetId).first();
      if (!target) {
        return Response.json({ success: false, error: "Usuário não encontrado." }, { status: 404 });
      }
      if (target.email === MASTER_ADMIN_EMAIL && action !== "approve") {
        return Response.json({ success: false, error: "Conta raiz SUPER_ADMIN não pode ser revogada." }, { status: 403 });
      }

      const nowIso = new Date().toISOString();

      if (action === "approve") {
        const finalRole = target.email === MASTER_ADMIN_EMAIL
          ? "SUPER_ADMIN"
          : ALLOWED_ROLES.has(requestedRole) ? requestedRole : "VIEWER";
        const days = VALIDITY_DAYS_MAP[validityKey] ?? null;
        const expiresAt = days ? new Date(Date.now() + days * 24 * 3600 * 1000).toISOString() : null;
        const productsJson = Array.isArray(body.allowedProducts) ? JSON.stringify(body.allowedProducts) : '["Todos (Frota)"]';

        await db
          .prepare(
            "UPDATE auth_users SET status = 'APPROVED', role = ?, allowed_products_json = ?, expires_at = ?, approved_by = ?, approved_at = ? WHERE id = ?"
          )
          .bind(finalRole, productsJson, expiresAt, auth.actor, nowIso, targetId)
          .run();

        await appendWormEvent(db, "ADMIN_APPROVED", auth.actor, target.email, { role: finalRole, validity: validityKey });
        return Response.json({ success: true, status: "APPROVED", role: finalRole, expiresAt });
      }

      if (action === "reject") {
        await db.prepare("UPDATE auth_users SET status = 'REJECTED' WHERE id = ?").bind(targetId).run();
        await appendWormEvent(db, "ADMIN_REJECTED", auth.actor, target.email, {});
        return Response.json({ success: true, status: "REJECTED" });
      }

      // revoke (Kill-Switch)
      await db
        .prepare("UPDATE auth_users SET status = 'REVOKED', sessions_revoked_before = ? WHERE id = ?")
        .bind(nowIso, targetId)
        .run();
      await db.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ?").bind(nowIso, targetId).run();
      await appendWormEvent(db, "SESSION_REVOKED", auth.actor, target.email, { reason: "admin_kill_switch" });
      return Response.json({ success: true, status: "REVOKED" });
    }
  }

  return Response.json({ success: false, error: "Rota auth não encontrada." }, { status: 404 });
}
