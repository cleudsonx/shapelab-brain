import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getLatestSentinelStatusMap } from "../src/core/sentinel-store.ts";

test("getLatestSentinelStatusMap maps latest probe per product from D1", async () => {
  const mockDb = {
    prepare() {
      return {
        async all() {
          return {
            results: [
              { product_id: "B2B-personal-ia", status: "HEALTHY", http_status: 200, rtt_ms: 145, error_message: null, checked_at: "2026-12-24T15:00:00Z" },
              { product_id: "ReformAI", status: "DEGRADED", http_status: 502, rtt_ms: 910, error_message: "HTTP 502", checked_at: "2026-12-24T15:00:00Z" },
            ],
          };
        },
      };
    },
  };

  const map = await getLatestSentinelStatusMap(mockDb);
  assert.equal(map.size, 2);
  assert.deepEqual(map.get("B2B-personal-ia"), {
    status: "HEALTHY",
    httpStatus: 200,
    rttMs: 145,
    errorMessage: null,
    checkedAt: "2026-12-24T15:00:00Z",
  });
  assert.equal(map.get("ReformAI").status, "DEGRADED");
});

test("cockpit_app.html includes Fase A Founder Inbox, Sentinel badge, Sort control, and discreet synced button", () => {
  const html = fs.readFileSync(path.resolve("scripts/cockpit_app.html"), "utf-8");
  assert.match(html, /id="founderInboxCard"/);
  assert.match(html, /id="productSortSelect"/);
  assert.match(html, /function renderSentinelBadge\(/);
  assert.match(html, /Piloto automático ativo/);
  assert.match(html, /✓ Alinhado/);
});
