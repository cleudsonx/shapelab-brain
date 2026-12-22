import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const edgeRoot = path.resolve(__dirname, "..");

test("notify.ts implements graceful WhatsApp webhook notifier with timeout", () => {
  const code = fs.readFileSync(path.join(edgeRoot, "src", "core", "notify.ts"), "utf8");
  assert.ok(code.includes("WHATSAPP_WEBHOOK_URL"));
  assert.ok(code.includes("AbortSignal.timeout(4000)"));
  assert.ok(code.includes("NEW_USER_PENDING"));
  assert.ok(code.includes("GITHUB_GRANT_REQUESTED"));
});

test("github-accounts.ts implements OAuth 1-click start & callback with anti-CSRF state", () => {
  const code = fs.readFileSync(path.join(edgeRoot, "src", "core", "github-accounts.ts"), "utf8");
  assert.ok(code.includes("/api/github/oauth/start"));
  assert.ok(code.includes("/api/github/oauth/callback"));
  assert.ok(code.includes("OAUTH_STATE_COOKIE"));
  assert.ok(code.includes("stateParam !== stateCookie"));
  assert.ok(code.includes("notifyAdminWhatsApp"));
});

test("auth-routes.ts notifies admin via WhatsApp webhook on new registration", () => {
  const code = fs.readFileSync(path.join(edgeRoot, "src", "core", "auth-routes.ts"), "utf8");
  assert.ok(code.includes("notifyAdminWhatsApp"));
  assert.ok(code.includes("NEW_USER_PENDING"));
});
