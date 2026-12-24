import test from "node:test";
import assert from "node:assert/strict";
import { reportSentinelChangesToGrowthCore, signHmacSha256 } from "../src/core/growth-core-client.ts";
import { getOpenSentinelAlertProductIds } from "../src/core/sentinel-store.ts";

test("reportSentinelChangesToGrowthCore skips gracefully when secret is unset", async () => {
  const res = await reportSentinelChangesToGrowthCore(
    {},
    [{ product_id: "b2b-personal-ia", status: "OFFLINE", event_type: "incident_opened", http_status: 503, rtt_ms: 3000 }],
  );
  assert.equal(res.sent, false);
  assert.equal(res.skipped, true);
  assert.match(res.reason || "", /GROWTH_CORE_SENTINEL_SECRET/);
});

test("reportSentinelChangesToGrowthCore signs payload with HMAC-SHA256 and posts to /v1/sentinel/ingest", async () => {
  let capturedUrl = "";
  let capturedInit = null;
  const mockFetch = async (url, init) => {
    capturedUrl = String(url);
    capturedInit = init;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  const secret = "test-sentinel-secret";
  const events = [
    { product_id: "b2b-personal-ia", status: "DEGRADED", event_type: "incident_opened", http_status: 502, rtt_ms: 1200 },
  ];

  const res = await reportSentinelChangesToGrowthCore(
    { GROWTH_CORE_URL: "https://growth-core.shapelab.ia.br/", GROWTH_CORE_SENTINEL_SECRET: secret },
    events,
    { fetchImpl: mockFetch, nowSeconds: 1700000000 },
  );

  assert.equal(res.sent, true);
  assert.equal(capturedUrl, "https://growth-core.shapelab.ia.br/v1/sentinel/ingest");
  assert.equal(capturedInit.headers["X-Timestamp"], "1700000000");
  assert.equal(capturedInit.headers["X-Source"], "cockpit-edge-sentinel");

  const expectedSig = await signHmacSha256(secret, "1700000000", capturedInit.body);
  assert.equal(capturedInit.headers["X-Signature"], expectedSig);
});

test("getOpenSentinelAlertProductIds returns only products currently in alert state", async () => {
  const open = new Set(["b2b-personal-ia"]);
  const mockDb = {
    prepare() {
      return {
        _id: "",
        bind(id) {
          this._id = id;
          return this;
        },
        async first() {
          return open.has(this._id) ? { product_id: this._id } : null;
        },
      };
    },
  };

  const result = await getOpenSentinelAlertProductIds(mockDb, ["b2b-personal-ia", "mecanic-saas"]);
  assert.deepEqual(result, ["b2b-personal-ia"]);
});
