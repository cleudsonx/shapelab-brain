import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Edge Worker implements /api/doctor and /api/auto-heal routes", () => {
  const idx = fs.readFileSync(path.resolve("infra/cockpit-edge/src/index.ts"), "utf-8");
  assert.match(idx, /url\.pathname === "\/api\/doctor"/);
  assert.match(idx, /url\.pathname === "\/api\/auto-heal"/);
  assert.match(idx, /ShapeLab Brain & Edge Doctor/);
  assert.match(idx, /EDGE_APPLY/);
});

test("cockpit_app.html removes hardcoded 127.0.0.1 doctor URL and includes guided Auto-Heal box", () => {
  const html = fs.readFileSync(path.resolve("scripts/cockpit_app.html"), "utf-8");
  assert.doesNotMatch(html, /http:\/\/127\.0\.0\.1:3333\/api\/doctor/);
  assert.doesNotMatch(html, /para gravar patches no disco\./);
  assert.doesNotMatch(html, /para injetar no disco\./);
  assert.match(html, /id="autoHealGuidanceBox"/);
  assert.match(html, /function renderAutoHealGuidance\(/);
});
