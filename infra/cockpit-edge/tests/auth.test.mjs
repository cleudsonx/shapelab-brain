import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const edgeRoot = path.resolve(__dirname, "..");

test("0001_auth_onboarding.sql defines all 4 Zero-Trust D1 tables", () => {
  const sql = fs.readFileSync(path.join(edgeRoot, "migrations", "0001_auth_onboarding.sql"), "utf8");
  for (const tbl of ["auth_users", "auth_sessions", "auth_rate_limits", "auth_audit_worm"]) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`), `Missing table ${tbl}`);
  }
  assert.ok(sql.includes("PENDING_APPROVAL"), "Default status must be PENDING_APPROVAL");
});

test("auth.ts enforces MASTER_ADMIN_EMAIL cleudsonx@gmail.com and PBKDF2 100k", () => {
  const authTs = fs.readFileSync(path.join(edgeRoot, "src", "core", "auth.ts"), "utf8");
  assert.ok(authTs.includes('MASTER_ADMIN_EMAIL = "cleudsonx@gmail.com"'));
  assert.ok(authTs.includes("PBKDF2_ITERATIONS = 100_000"));
  assert.ok(authTs.includes("timingSafeEqualBytes"));
  assert.ok(authTs.includes("isSyntheticAccount"));
  assert.ok(authTs.includes("HttpOnly; Secure; SameSite=Strict"));
});

test("auth-routes.ts implements fail-closed register, login, bootstrap and admin review", () => {
  const routes = fs.readFileSync(path.join(edgeRoot, "src", "core", "auth-routes.ts"), "utf8");
  assert.ok(routes.includes("/api/auth/register"));
  assert.ok(routes.includes("/api/auth/login"));
  assert.ok(routes.includes("/api/auth/logout"));
  assert.ok(routes.includes("/api/auth/me"));
  assert.ok(routes.includes("/api/auth/bootstrap-admin"));
  assert.ok(routes.includes("/api/auth/admin/users"));
  assert.ok(routes.includes("/api/auth/admin/review"));
  assert.ok(routes.includes('auth.role !== "SUPER_ADMIN"'));
  assert.ok(routes.includes("ANTI_TAKEOVER_BLOCKED"));
  assert.ok(routes.includes("Retry-After"));
});

test("wrangler.jsonc binds AUTH_DB D1 to growth-core-db", () => {
  const cfg = fs.readFileSync(path.join(edgeRoot, "wrangler.jsonc"), "utf8");
  assert.ok(cfg.includes('"binding": "AUTH_DB"'));
  assert.ok(cfg.includes("bdfee38d-9e2f-4947-8198-89e8da8cd672"));
});
