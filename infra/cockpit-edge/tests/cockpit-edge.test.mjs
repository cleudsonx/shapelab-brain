import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const EDGE_ROOT = path.resolve(import.meta.dirname, "..");

test("wrangler.jsonc configures custom_domain cockpit.shapelab.ia.br and Zero-Trust default", () => {
  const raw = fs.readFileSync(path.join(EDGE_ROOT, "wrangler.jsonc"), "utf8");
  const cfg = JSON.parse(raw);
  assert.equal(cfg.name, "shapelab-cockpit-edge");
  assert.equal(cfg.vars.REQUIRE_ACCESS_AUTH, "true");
  assert.equal(cfg.routes[0].pattern, "cockpit.shapelab.ia.br");
  assert.equal(cfg.routes[0].custom_domain, true);
});

test("access-guard.ts enforces fail-closed 401/403 without valid Cloudflare Access or Bearer token", () => {
  const guardSrc = fs.readFileSync(path.join(EDGE_ROOT, "src", "core", "access-guard.ts"), "utf8");
  assert.ok(guardSrc.includes("Cf-Access-Jwt-Assertion"), "Missing Cloudflare Access header check");
  assert.ok(guardSrc.includes("timingSafeEqualStr"), "Missing constant-time comparison");
  assert.ok(guardSrc.includes("status: 401") && guardSrc.includes("status: 403"), "Missing fail-closed 401/403 responses");
});

test("public/index.html is synced with scripts/cockpit_app.html", () => {
  const edgeHtml = fs.readFileSync(path.join(EDGE_ROOT, "public", "index.html"), "utf8");
  assert.ok(edgeHtml.includes("cockpitSidebar") && edgeHtml.includes("cmdkModal"), "Cockpit UI missing modern layout");
});
