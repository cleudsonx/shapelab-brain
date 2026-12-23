import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { register } from "node:module";
import fs from "node:fs";
import path from "node:path";

const EDGE_ROOT = path.resolve(import.meta.dirname, "..");

// Resolve extensionless relative imports (e.g. "./auth") to ".ts" for Node 22 native type-stripping
const loaderSource = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith(".") && !/\\.(ts|js|mjs|cjs|json)$/.test(specifier)) {
    try {
      return await nextResolve(specifier + ".ts", context);
    } catch {}
  }
  return nextResolve(specifier, context);
}
`;
register("data:text/javascript," + encodeURIComponent(loaderSource), import.meta.url);

const accessGuardMod = await import("../src/core/access-guard.ts");
const notifyMod = await import("../src/core/notify.ts");
const edgeSearchMod = await import("../src/core/semantic-search-edge.ts");
const mcpEdgeMod = await import("../src/core/mcp-edge.ts");
const sentinelStoreMod = await import("../src/core/sentinel-store.ts");

function b64url(input) {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : Buffer.from(input);
  return buf.toString("base64url");
}

async function signJwtRs256(privateKey, header, payload) {
  const headerB64 = b64url(JSON.stringify(header));
  const payloadB64 = b64url(JSON.stringify(payload));
  const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sig = await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, data);
  return `${headerB64}.${payloadB64}.${b64url(new Uint8Array(sig))}`;
}

test("verifyCloudflareAccessJwt validates genuine RS256 JWT and rejects tampered/expired/wrong-aud tokens", async () => {
  const kp = await webcrypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"]
  );
  const pubJwk = await webcrypto.subtle.exportKey("jwk", kp.publicKey);
  pubJwk.kid = "test-kid-1";

  const now = Math.floor(Date.now() / 1000);
  const validToken = await signJwtRs256(
    kp.privateKey,
    { alg: "RS256", kid: "test-kid-1" },
    {
      email: "cleudsonx@gmail.com",
      iss: "https://shapelab.cloudflareaccess.com",
      aud: ["aud-cockpit-123"],
      exp: now + 300,
    }
  );

  const ok = await accessGuardMod.verifyCloudflareAccessJwt(
    validToken,
    "shapelab.cloudflareaccess.com",
    "aud-cockpit-123",
    [pubJwk]
  );
  assert.deepEqual(ok, { ok: true, email: "cleudsonx@gmail.com" });

  // Wrong audience
  const badAud = await accessGuardMod.verifyCloudflareAccessJwt(
    validToken,
    "shapelab.cloudflareaccess.com",
    "other-aud",
    [pubJwk]
  );
  assert.equal(badAud.ok, false);

  // Tampered payload
  const parts = validToken.split(".");
  const tamperedPayload = b64url(JSON.stringify({ email: "attacker@evil.com", iss: "https://shapelab.cloudflareaccess.com", aud: ["aud-cockpit-123"], exp: now + 300 }));
  const tampered = `${parts[0]}.${tamperedPayload}.${parts[2]}`;
  const badSig = await accessGuardMod.verifyCloudflareAccessJwt(
    tampered,
    "shapelab.cloudflareaccess.com",
    "aud-cockpit-123",
    [pubJwk]
  );
  assert.equal(badSig.ok, false);

  // Expired token
  const expiredToken = await signJwtRs256(
    kp.privateKey,
    { alg: "RS256", kid: "test-kid-1" },
    { email: "cleudsonx@gmail.com", iss: "https://shapelab.cloudflareaccess.com", aud: ["aud-cockpit-123"], exp: now - 10 }
  );
  const expired = await accessGuardMod.verifyCloudflareAccessJwt(
    expiredToken,
    "shapelab.cloudflareaccess.com",
    "aud-cockpit-123",
    [pubJwk]
  );
  assert.equal(expired.ok, false);
});

test("authorizeRequestAsync fails closed on unverified Cf-Access-Jwt-Assertion when CF_ACCESS_TEAM_DOMAIN is unset", async () => {
  const forged = new Request("https://cockpit.shapelab.ia.br/api/data", {
    headers: {
      "Cf-Access-Jwt-Assertion": "aaa.bbb.ccc",
      "Cf-Access-Authenticated-User-Email": "cleudsonx@gmail.com",
    },
  });
  const res = await accessGuardMod.authorizeRequestAsync(forged, { REQUIRE_ACCESS_AUTH: "true" });
  assert.equal(res.ok, false);
  assert.equal(res.response.status, 403);
});

test("authorizeRequest enforces 401 without creds, 403 on wrong bearer, ok on valid bearer", () => {
  const noCreds = accessGuardMod.authorizeRequest(new Request("https://cockpit.shapelab.ia.br/api/data"), {
    REQUIRE_ACCESS_AUTH: "true",
    COCKPIT_ADMIN_TOKEN: "secret-123",
  });
  assert.equal(noCreds.ok, false);
  assert.equal(noCreds.response.status, 401);

  const badBearer = accessGuardMod.authorizeRequest(
    new Request("https://cockpit.shapelab.ia.br/api/data", { headers: { Authorization: "Bearer wrong" } }),
    { REQUIRE_ACCESS_AUTH: "true", COCKPIT_ADMIN_TOKEN: "secret-123" }
  );
  assert.equal(badBearer.ok, false);
  assert.equal(badBearer.response.status, 403);

  const goodBearer = accessGuardMod.authorizeRequest(
    new Request("https://cockpit.shapelab.ia.br/api/data", { headers: { Authorization: "Bearer secret-123" } }),
    { REQUIRE_ACCESS_AUTH: "true", COCKPIT_ADMIN_TOKEN: "secret-123" }
  );
  assert.equal(goodBearer.ok, true);
  assert.equal(goodBearer.authMethod, "bearer-admin");
  assert.equal(goodBearer.role, "SUPER_ADMIN");
});

test("notifyAdminWhatsApp degrades gracefully when webhook URL is unset", async () => {
  const r = await notifyMod.notifyAdminWhatsApp({}, {
    event: "FLEET_SENTINEL_ALERT",
    title: "Test Alert",
    actorEmail: "sentinel@shapelab.ia.br",
    detail: "HTTP 503",
    actionUrl: "https://cockpit.shapelab.ia.br/cockpit",
  });
  assert.equal(r.sent, false);
});

test("wrangler.jsonc disables workers_dev", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(EDGE_ROOT, "wrangler.jsonc"), "utf8"));
  assert.equal(cfg.workers_dev, false);
});

test("searchSemanticIndex ranks real chunks from memory/semantic_index.json", () => {
  const idxPath = path.resolve(EDGE_ROOT, "..", "..", "memory", "semantic_index.json");
  const idx = JSON.parse(fs.readFileSync(idxPath, "utf8"));
  const res = edgeSearchMod.searchSemanticIndex(idx, { query: "anti takeover pbkdf2", topK: 3, minScore: 0.1 });
  assert.equal(res.engine, "edge-bm25");
  assert.ok(res.matchedCount >= 1, "Expected at least 1 ranked match");
  assert.ok(res.matches[0].score === 1, "Top match score should be normalized to 1");
  assert.ok(res.matches[0].file.includes("security") || res.matches[0].file.includes("CORE_CONSTITUTION"));
});

test("handleMcpJsonRpc handles initialize, resources/list, tools/list, and brain_semantic_search", async () => {
  const idxPath = path.resolve(EDGE_ROOT, "..", "..", "memory", "semantic_index.json");
  const idx = JSON.parse(fs.readFileSync(idxPath, "utf8"));
  const ctx = {
    owner: "cleudsonx",
    brainRepo: "shapelab-brain",
    loadSnapshot: async () => ({ centralVersion: "2.20.20", products: [] }),
    loadSemanticIndex: async () => idx,
  };

  const init = await mcpEdgeMod.handleMcpJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize" }, ctx);
  assert.equal(init.result.serverInfo.name, "shapelab-brain-mcp-edge");

  const resources = await mcpEdgeMod.handleMcpJsonRpc({ jsonrpc: "2.0", id: 2, method: "resources/list" }, ctx);
  assert.ok(resources.result.resources.length >= 5);

  const tools = await mcpEdgeMod.handleMcpJsonRpc({ jsonrpc: "2.0", id: 3, method: "tools/list" }, ctx);
  assert.ok(tools.result.tools.some((t) => t.name === "brain_semantic_search"));

  const call = await mcpEdgeMod.handleMcpJsonRpc(
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "brain_semantic_search", arguments: { query: "asaas split", topK: 2 } } },
    ctx
  );
  const parsed = JSON.parse(call.result.content[0].text);
  assert.ok(parsed.matchedCount >= 1);

  const unknown = await mcpEdgeMod.handleMcpJsonRpc({ jsonrpc: "2.0", id: 5, method: "nope/method" }, ctx);
  assert.equal(unknown.error.code, -32601);
});

test("sentinel-store persists checks and enforces D1 alert cooldown gracefully", async () => {
  const state = new Map();
  const checks = [];
  const mockDb = {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            sql,
            args,
            async first() {
              if (sql.includes("FROM sentinel_alert_state")) {
                const row = state.get(args[0]);
                return row || null;
              }
              return null;
            },
            async all() {
              if (sql.includes("FROM sentinel_checks")) {
                return { results: checks.slice(0, args[args.length - 1]) };
              }
              return { results: [] };
            },
          };
        },
      };
    },
    async batch(stmts) {
      for (const s of stmts) {
        if (s.sql.includes("INSERT INTO sentinel_checks")) checks.push({ product_id: s.args[0], status: s.args[2] });
        if (s.sql.includes("INSERT INTO sentinel_alert_state")) state.set(s.args[0], { last_alert_at: s.args[1] });
        if (s.sql.includes("DELETE FROM sentinel_alert_state")) state.delete(s.args[0]);
      }
    },
  };

  const now = Date.now();
  const fail = [{ productId: "mr-coach", probeUrl: "https://shapelab.ia.br", status: "OFFLINE", httpStatus: null, rttMs: 5000, errorMessage: "timeout" }];
  assert.equal(await sentinelStoreMod.recordSentinelChecks(mockDb, fail), true);
  assert.equal((await sentinelStoreMod.getSentinelHistory(mockDb, null, 10)).checks.length, 1);

  const first = await sentinelStoreMod.filterFreshFailuresWithD1(mockDb, fail, 60_000, now);
  assert.equal(first.length, 1);
  await sentinelStoreMod.markSentinelAlertsSent(mockDb, fail, new Date(now).toISOString());

  const second = await sentinelStoreMod.filterFreshFailuresWithD1(mockDb, fail, 60_000, now + 10_000);
  assert.equal(second.length, 0);

  await sentinelStoreMod.clearSentinelAlertState(mockDb, ["mr-coach"]);
  const third = await sentinelStoreMod.filterFreshFailuresWithD1(mockDb, fail, 60_000, now + 15_000);
  assert.equal(third.length, 1);
});
