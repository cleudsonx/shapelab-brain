import test from "node:test";
import assert from "node:assert/strict";
import { handleCortexDispatch, resolveTargetRepo } from "../src/core/cortex-dispatch.ts";
import { signHmacSha256 } from "../src/core/growth-core-client.ts";

test("handleCortexDispatch fails closed (503 without secret, 401 on bad signature)", async () => {
  const reqNoSecret = new Request("https://cockpit.shapelab.ia.br/v1/cortex/dispatch", {
    method: "POST",
    body: JSON.stringify({ action: "create_pr", runId: "run-1234", productId: "reformai" }),
  });
  const r503 = await handleCortexDispatch(reqNoSecret, {});
  assert.equal(r503.status, 503);

  const reqBadSig = new Request("https://cockpit.shapelab.ia.br/v1/cortex/dispatch", {
    method: "POST",
    headers: { "X-Timestamp": "1700000000", "X-Signature": "sha256=deadbeef" },
    body: JSON.stringify({ action: "create_pr", runId: "run-1234", productId: "reformai" }),
  });
  const r401 = await handleCortexDispatch(reqBadSig, { GROWTH_CORE_SENTINEL_SECRET: "secret-ok" }, { nowSeconds: 1700000000 });
  assert.equal(r401.status, 401);
});

test("handleCortexDispatch verifies HMAC, creates branch+PR via GitHub API, and logs WORM", async () => {
  assert.equal(resolveTargetRepo("reformai"), "ReformAI");
  assert.equal(resolveTargetRepo("b2b-personal-ia"), "B2B-personal-ia");

  const secret = "bridge-shared-secret-ok";
  const ts = "1700000000";
  const payload = JSON.stringify({
    action: "create_pr",
    runId: "abcdef12-3456-7890-abcd-ef1234567890",
    productId: "reformai",
    branch: "agent/abcdef12",
    diffSummary: "Add CSP header allowance",
  });
  const sig = await signHmacSha256(secret, ts, payload);

  const calls = [];
  const worm = [];
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method || "GET" });
    if (String(url).endsWith("/git/ref/heads/main")) {
      return new Response(JSON.stringify({ object: { sha: "base_sha_123" } }), { status: 200 });
    }
    if (String(url).endsWith("/git/refs")) {
      return new Response(JSON.stringify({ ref: "refs/heads/agent/abcdef12" }), { status: 201 });
    }
    if (String(url).includes("/contents/")) {
      return new Response(JSON.stringify({ content: {} }), { status: 201 });
    }
    if (String(url).endsWith("/pulls")) {
      return new Response(JSON.stringify({ html_url: "https://github.com/cleudsonx/ReformAI/pull/99" }), { status: 201 });
    }
    return new Response("{}", { status: 404 });
  };

  const mockDb = {
    prepare(sql) {
      return {
        bind(...args) {
          this._args = args;
          return this;
        },
        async run() {
          if (sql.includes("worm_audit_log")) worm.push(this._args[2]);
          return { meta: { changes: 1 } };
        },
      };
    },
  };

  const req = new Request("https://cockpit.shapelab.ia.br/v1/cortex/dispatch", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Timestamp": ts, "X-Signature": sig },
    body: payload,
  });

  const res = await handleCortexDispatch(
    req,
    { GROWTH_CORE_SENTINEL_SECRET: secret, GITHUB_OWNER: "cleudsonx", GITHUB_TOKEN: "ghp_mock", AUTH_DB: mockDb },
    { fetchImpl: mockFetch, nowSeconds: 1700000000 }
  );

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, "pr_created");
  assert.equal(data.pr_url, "https://github.com/cleudsonx/ReformAI/pull/99");
  assert.equal(calls.length, 4);
  assert.equal(worm[0], "cortex.bridge.create_pr:reformai");
});
