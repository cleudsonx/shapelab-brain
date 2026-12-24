import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("PWA manifest.json and icon.svg exist and are valid", () => {
  const manifestPath = path.resolve("infra/cockpit-edge/public/manifest.json");
  const iconPath = path.resolve("infra/cockpit-edge/public/icon.svg");
  assert.ok(fs.existsSync(manifestPath));
  assert.ok(fs.existsSync(iconPath));

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/cockpit");
  assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 2);
});

test("cockpit_app.html links manifest.json and icon.svg", () => {
  const html = fs.readFileSync(path.resolve("scripts/cockpit_app.html"), "utf-8");
  assert.match(html, /rel="manifest" href="\/manifest\.json"/);
  assert.match(html, /href="\/icon\.svg"/);
});

test("Edge cron includes Auto-Sync (1 product/tick) and Daily Pulse deduplication", () => {
  const idx = fs.readFileSync(path.resolve("infra/cockpit-edge/src/index.ts"), "utf-8");
  assert.match(idx, /AUTO_SYNC_ENABLED/);
  assert.match(idx, /__daily_pulse__/);
  assert.match(idx, /Pulso Diário \(08:00 BRT\)/);
});
