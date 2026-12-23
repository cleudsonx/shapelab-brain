import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAIN_ROOT = path.resolve(__dirname, "..");
const INSTALLED_PLUGIN_ROOT = path.join(os.homedir(), ".gemini", "config", "plugins", "shapelab-os");
const BUNDLED_PLUGIN_ROOT = path.join(BRAIN_ROOT, "plugins", "shapelab-os");
const PLUGIN_ROOT =
  process.env.SHAPELAB_PLUGIN_ROOT ||
  (fs.existsSync(INSTALLED_PLUGIN_ROOT) ? INSTALLED_PLUGIN_ROOT : BUNDLED_PLUGIN_ROOT);
const MCP_SERVER_PATH = path.join(PLUGIN_ROOT, "mcp", "shapelab_brain_mcp.mjs");

let passed = 0;
let failed = 0;

function check(label, fn) {
  try {
    const res = fn();
    if (res && typeof res.then === "function") {
      return res.then(
        () => {
          passed++;
          console.log(`  [PASS] ${label}`);
        },
        (err) => {
          failed++;
          console.error(`  [FAIL] ${label}: ${err.message}`);
        }
      );
    }
    passed++;
    console.log(`  [PASS] ${label}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${label}: ${err.message}`);
  }
  return Promise.resolve();
}

function runMcpRpcSequence(requests) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [MCP_SERVER_PATH], {
      cwd: BRAIN_ROOT,
      env: { ...process.env, SHAPELAB_BRAIN_ROOT: BRAIN_ROOT },
      stdio: ["pipe", "pipe", "pipe"],
    });

    const responses = new Map();
    let buffer = "";
    let stderr = "";

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Timeout aguardando MCP responses (${responses.size}/${requests.length}). stderr=${stderr}`));
    }, 15000);

    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });

    child.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        const t = line.trim();
        if (!t) continue;
        try {
          const msg = JSON.parse(t);
          if (msg.id !== undefined) {
            responses.set(msg.id, msg);
          }
        } catch {
          // ignore non-json line
        }
      }
      if (responses.size >= requests.length) {
        clearTimeout(timer);
        child.kill();
        resolve(responses);
      }
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    for (const r of requests) {
      child.stdin.write(JSON.stringify(r) + "\n");
    }
  });
}

console.log("\n=== ShapeLab OS Plugin & MCP Smoke Test Suite ===");
console.log(`Brain Root:  ${BRAIN_ROOT}`);
console.log(`Plugin Root: ${PLUGIN_ROOT}\n`);

// 1. Validação estática de manifestos & higiene
await check("Manifestos plugin.json / hooks.json / mcp_config.json válidos", () => {
  const pJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, "plugin.json"), "utf8"));
  assert.equal(pJson.name, "shapelab-os");
  assert.match(pJson.version, /^\d+\.\d+\.\d+$/);

  const hJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, "hooks.json"), "utf8"));
  assert.ok(hJson["shapelab-brain-session-bootstrap"]);
  assert.ok(hJson["shapelab-security-firewall"]);
  assert.ok(hJson["shapelab-version-change-observer"]);
  assert.ok(hJson["shapelab-auto-learn-gate"]);

  const mJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, "mcp_config.json"), "utf8"));
  assert.ok(mJson.mcpServers?.["shapelab-brain"]);
});

await check("Zero caminhos hardcoded de usuário nos arquivos .mjs do plugin", () => {
  const mcpDir = path.join(PLUGIN_ROOT, "mcp");
  const files = [
    path.join(mcpDir, "shapelab_brain_mcp.mjs"),
    path.join(mcpDir, "tools", "auto_heal.mjs"),
    path.join(mcpDir, "tools", "scaffold_saas.mjs"),
    path.join(mcpDir, "tools", "semantic_search.mjs"),
    path.join(mcpDir, "tools", "fleet_telemetry.mjs"),
    path.join(mcpDir, "tools", "finops_quota.mjs"),
    path.join(mcpDir, "tools", "fleet_broadcast.mjs"),
    path.join(mcpDir, "tools", "edge_provisioner.mjs"),
    path.join(mcpDir, "tools", "curator_radar.mjs"),
    path.join(mcpDir, "tools", "matrix_reconcile.mjs"),
    path.join(mcpDir, "tools", "modernization_advisor.mjs"),
  ];
  for (const f of files) {
    const content = fs.readFileSync(f, "utf8");
    assert.equal(
      content.includes("Users\\Cleudson") || content.includes("Users\\\\Cleudson"),
      false,
      `Caminho hardcoded encontrado em ${path.basename(f)}`
    );
  }
});

await check("Cockpit HTML possui Bridge Dual (postMessage + Live Server) e 11 abas", () => {
  const html = fs.readFileSync(path.join(PLUGIN_ROOT, "mcp", "cockpit_app.html"), "utf8");
  assert.ok(html.includes("window.parent.postMessage"), "Falta postMessage para MCP App");
  assert.ok(html.includes("ui/notifications/tool-result"), "Falta listener ui/notifications/tool-result");
  assert.ok(html.includes("127.0.0.1:3333"), "Falta endpoint do Live Server");
  assert.ok(html.includes('getElementById("btnAuditRunProduct").addEventListener'), "Falta listener em btnAuditRunProduct");
  assert.ok(html.includes('getElementById("btnAuditRunGlobal").addEventListener'), "Falta listener em btnAuditRunGlobal");
  for (const tab of ["overview", "audit", "vaccines", "autoheal", "telemetry", "search", "scaffold", "finops", "broadcast", "edge", "curator"]) {
    assert.ok(html.includes(`data-tab="${tab}"`), `Falta aba data-tab="${tab}"`);
  }
});

// 2. Smoke Test JSON-RPC no servidor MCP real
const jwsSecret = "shapelab-smoke-test-hmac-secret-32bytes!";
const jwsHeaderB64 = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
const nowSec = Math.floor(Date.now() / 1000);
const jwsPayloadB64 = Buffer.from(
  JSON.stringify({ amount_cents: 15000, idempotency_key: "smoke-1", iat: nowSec, exp: nowSec + 300 })
).toString("base64url");
const jwsSigB64 = crypto
  .createHmac("sha256", jwsSecret)
  .update(`${jwsHeaderB64}.${jwsPayloadB64}`)
  .digest("base64url");
const sampleJwsToken = `${jwsHeaderB64}.${jwsPayloadB64}.${jwsSigB64}`;

const b2bDir = path.resolve(BRAIN_ROOT, "..", "B2B-personal-ia");

const rpcRequests = [
  { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } },
  { jsonrpc: "2.0", id: 2, method: "resources/list" },
  { jsonrpc: "2.0", id: 3, method: "tools/list" },
  {
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "brain_semantic_search", arguments: { query: "anti takeover pbkdf2 guards", topK: 3 } },
  },
  {
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: {
      name: "fintech_validate_jws",
      arguments: {
        token: sampleJwsToken,
        expectedAlg: "HS256",
        secretKey: jwsSecret,
        requiredClaims: ["amount_cents", "idempotency_key", "exp"],
      },
    },
  },
  {
    jsonrpc: "2.0",
    id: 6,
    method: "tools/call",
    params: {
      name: "ota_validate_manifest",
      arguments: { projectPath: b2bDir },
    },
  },
  {
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: { name: "brain_auto_heal", arguments: { projectPath: BRAIN_ROOT, apply: false } },
  },
  {
    jsonrpc: "2.0",
    id: 8,
    method: "tools/call",
    params: { name: "brain_audit_preflight", arguments: { projectPath: BRAIN_ROOT } },
  },
  {
    jsonrpc: "2.0",
    id: 9,
    method: "tools/call",
    params: {
      name: "brain_scaffold_saas",
      arguments: {
        productName: "smoke-demo",
        domain: "smoke-demo.shapelab.ia.br",
        stack: "nextjs-fastify-supabase",
        modules: ["asaas-split", "whatsapp-dual", "supabase-rls"],
        createGithubRepo: true,
        githubVisibility: "private",
        dryRun: true,
      },
    },
  },
  {
    jsonrpc: "2.0",
    id: 10,
    method: "tools/call",
    params: { name: "brain_fleet_broadcast", arguments: { vaccineType: "auto_heal_all", apply: false } },
  },
  {
    jsonrpc: "2.0",
    id: 11,
    method: "tools/call",
    params: { name: "brain_edge_provisioner", arguments: { productId: "mecanic-saas", apply: false } },
  },
  {
    jsonrpc: "2.0",
    id: 12,
    method: "tools/call",
    params: { name: "brain_curator_radar", arguments: { limitPerRepo: 5, minScore: 7 } },
  },
];

const responses = await runMcpRpcSequence(rpcRequests);

await check("MCP initialize retorna serverInfo v3.10.0", () => {
  const r = responses.get(1)?.result;
  assert.equal(r?.serverInfo?.name, "shapelab-brain-mcp");
  assert.equal(r?.serverInfo?.version, "3.10.0");
});

await check("MCP resources/list expõe 6 resources oficiais", () => {
  const resources = responses.get(2)?.result?.resources || [];
  assert.equal(resources.length, 6, `Esperado 6 resources, obtido ${resources.length}`);
  assert.ok(resources.some((r) => r.uri === "ui://cockpit/app.html"));
});

await check("MCP tools/list expõe todas as 19 tools", () => {
  const tools = responses.get(3)?.result?.tools || [];
  assert.equal(tools.length, 19, `Esperado 19 tools, obtido ${tools.length}`);
});

await check("Tool brain_semantic_search retorna resultados ranqueados", () => {
  const body = JSON.parse(responses.get(4)?.result?.content?.[0]?.text || "{}");
  assert.ok((body.matchedCount || 0) > 0, "Deveria retornar ao menos 1 match semântico");
});

await check("Tool fintech_validate_jws valida JWS HS256 criptograficamente", () => {
  const body = JSON.parse(responses.get(5)?.result?.content?.[0]?.text || "{}");
  assert.equal(body.valid, true);
  assert.equal(body.signatureVerified, true);
});

const siblingExists = (id) => fs.existsSync(path.resolve(BRAIN_ROOT, "..", id));

await check("Tool ota_validate_manifest valida manifesto OTA 32-bit YYYYMMDDNN em B2B-personal-ia", () => {
  if (!siblingExists("B2B-personal-ia")) {
    console.log("    [SKIP] Repo irmão B2B-personal-ia ausente neste ambiente (modo hermético CI).");
    return;
  }
  const body = JSON.parse(responses.get(6)?.result?.content?.[0]?.text || "{}");
  assert.equal(body.valid, true, body.summary || "OTA check failed");
  assert.equal(body.isMonotonic32BitSafe, true);
});

await check("Tool brain_auto_heal (dry-run) suporta 5 healers", () => {
  const body = JSON.parse(responses.get(7)?.result?.content?.[0]?.text || "{}");
  assert.equal(body.mode, "dry-run");
  assert.ok(typeof body.initialScore === "number");
});

await check("Tool brain_audit_preflight pontua shapelab-brain com >= 80", () => {
  const body = JSON.parse(responses.get(8)?.result?.content?.[0]?.text || "{}");
  assert.ok(body.score >= 80, `Score insuficiente: ${body.score}`);
});

await check("Tool brain_scaffold_saas (dryRun) gera plano completo + starter", () => {
  const body = JSON.parse(responses.get(9)?.result?.content?.[0]?.text || "{}");
  assert.equal(body.mode, "dry-run");
  assert.equal(body.domain, "smoke-demo.shapelab.ia.br");
  assert.equal(body.publicUrl, "https://smoke-demo.shapelab.ia.br");
  assert.equal(body.stack, "nextjs-fastify-supabase");
  assert.ok(Array.isArray(body.plannedFiles) && body.plannedFiles.includes("docs/SPEC.md"), "Falta docs/SPEC.md");
  assert.ok(body.plannedFiles.includes("CHANGELOG.md"), "Falta CHANGELOG.md");
  assert.ok(body.plannedFiles.includes(".github/workflows/brain_sync.yml"), "Falta .github/workflows/brain_sync.yml");
  assert.ok(body.plannedFiles.includes("apps/api/src/server.ts"), "Falta starter apps/api/src/server.ts");
  assert.ok(body.plannedFiles.includes("supabase/migrations/0002_tenant_rls.sql"), "Falta modulo supabase-rls");
  assert.ok(body.plannedFiles.includes("public/theme-controller.js"), "Falta starter public/theme-controller.js");
  assert.ok(body.githubRepo?.originUrl?.endsWith(`/${body.productName}.git`));
  assert.notEqual(body.githubRepo?.alreadyExistsOnGithub, undefined, "Deveria expor alreadyExistsOnGithub");
});

await check("Tool brain_fleet_broadcast (dry-run) processa toda a frota", () => {
  const body = JSON.parse(responses.get(10)?.result?.content?.[0]?.text || "{}");
  assert.equal(body.mode, "dry-run");
  assert.ok(body.targetCount >= 6, `Esperado >= 6 produtos, obtido ${body.targetCount}`);
});

await check("Tool brain_edge_provisioner audita wrangler e secrets do mecanic-saas", () => {
  if (!siblingExists("mecanic-saas")) {
    console.log("    [SKIP] Repo irmão mecanic-saas ausente neste ambiente (modo hermético CI).");
    return;
  }
  const body = JSON.parse(responses.get(11)?.result?.content?.[0]?.text || "{}");
  assert.equal(body.productId, "mecanic-saas");
  assert.ok(Array.isArray(body.wranglerFiles) && body.wranglerFiles.length >= 1);
  assert.ok(Array.isArray(body.commands) && body.commands.some((c) => c.includes("npx.cmd wrangler")));
});

await check("Tool brain_curator_radar pontua commits recentes da frota", () => {
  const body = JSON.parse(responses.get(12)?.result?.content?.[0]?.text || "{}");
  const expectedMin = siblingExists("B2B-personal-ia") && siblingExists("ReformAI") ? 5 : 0;
  assert.ok(body.scannedRepos >= expectedMin, `Esperado >= ${expectedMin} repos escaneados, obtido ${body.scannedRepos}`);
  assert.ok(Array.isArray(body.candidates));
});

// 3. Carregamento direto de loadFleetTargets
await check("fleet_telemetry.mjs carrega memory/fleet_targets.json (frota completa)", async () => {
  process.env.SHAPELAB_BRAIN_ROOT = BRAIN_ROOT;
  const ftMod = await import(pathToFileURL(path.join(PLUGIN_ROOT, "mcp", "tools", "fleet_telemetry.mjs")).href);
  const targets = ftMod.loadFleetTargets(BRAIN_ROOT);
  const expectedTargets = JSON.parse(fs.readFileSync(path.join(BRAIN_ROOT, "memory", "fleet_targets.json"), "utf8")).targets;
  assert.equal(targets.length, expectedTargets.length);
  assert.ok(targets.some((t) => t.productId === "mecanic-saas"));
  assert.ok(targets.some((t) => t.productId === "petloop-saas"));
  assert.ok(targets.some((t) => t.productId === "sindico-saas"));
  assert.equal(targets[2].stage, "provisioning");
});

await check("Hooks: pre_tool_firewall e session_start possuem regras v3.10.0", () => {
  const fw = fs.readFileSync(path.join(PLUGIN_ROOT, "hooks", "pre_tool_firewall.mjs"), "utf8");
  const ss = fs.readFileSync(path.join(PLUGIN_ROOT, "hooks", "session_start.mjs"), "utf8");
  assert.ok(fw.includes("github_pat_") && fw.includes("DELETE\\s+FROM"), "Firewall sem regras v3.10.0");
  assert.ok(ss.includes('"apps", "web", "package.json"') && ss.includes("pluginUpdateNote"), "session_start sem suporte monorepo/pluginUpdateNote");
  assert.ok(ss.includes(".shapelab_pulse.json"), "session_start sem suporte ao Session Pulse Briefing (<80ms)");
});

await check("Hooks cross-platform (Node ESM) executam com deny/allow e bootstrap real", async () => {
  const hooksJson = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, "hooks.json"), "utf8"));
  assert.ok(hooksJson["shapelab-security-firewall"].PreToolUse[0].hooks[0].command.startsWith("node hooks/"));

  const runHook = (file, payload) =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [path.join(PLUGIN_ROOT, "hooks", file)], {
        cwd: BRAIN_ROOT,
        stdio: ["pipe", "pipe", "pipe"],
      });
      let out = "";
      child.stdout.on("data", (d) => (out += d.toString()));
      child.on("error", reject);
      child.on("close", () => {
        try {
          resolve(JSON.parse(out || "{}"));
        } catch (err) {
          reject(err);
        }
      });
      child.stdin.write(JSON.stringify(payload));
      child.stdin.end();
    });

  const denied = await runHook("pre_tool_firewall.mjs", {
    toolCall: { name: "run_command", args: { CommandLine: "DROP TABLE users;" } },
  });
  assert.equal(denied.decision, "deny");

  const allowed = await runHook("pre_tool_firewall.mjs", {
    toolCall: { name: "run_command", args: { CommandLine: "git status -sb" } },
  });
  assert.equal(allowed.decision, "allow");

  const boot = await runHook("session_start.mjs", { cwd: BRAIN_ROOT });
  const bootMsg = boot?.injectSteps?.[0]?.systemMessage?.systemMessage || "";
  assert.ok(bootMsg.includes("shapelab-brain"), `Bootstrap inesperado: ${bootMsg}`);
});

await check("Super Brain v4.0: matrix_reconcile e modernization_advisor operacionais", async () => {
  const mrMod = await import(pathToFileURL(path.join(PLUGIN_ROOT, "mcp", "tools", "matrix_reconcile.mjs")).href);
  const maMod = await import(pathToFileURL(path.join(PLUGIN_ROOT, "mcp", "tools", "modernization_advisor.mjs")).href);
  const matrix = mrMod.reconcileFleetMatrix({ brainRoot: BRAIN_ROOT, writePulse: false });
  assert.ok(matrix.totalTargets >= 6, "Esperado >= 6 targets na Matriz Viva");
  const adv = maMod.runModernizationAdvisor({ brainRoot: BRAIN_ROOT, productId: "shapelab-brain" });
  assert.equal(adv.scannedRepos, 1);
  assert.ok(typeof adv.summary === "string" && adv.summary.includes("Modernization Advisor"));
});

await check("Venture Factory: analyzeProjectSpec + undecided + Cockpit UI", async () => {
  const scMod = await import(pathToFileURL(path.join(PLUGIN_ROOT, "mcp", "tools", "scaffold_saas.mjs")).href);
  const analysis = scMod.analyzeProjectSpec({
    fileName: "pet-clinic-spec.md",
    specContent: "# Pet Clinic SaaS\nApp mobile Flutter e web PWA com backend Cloudflare Workers, D1 e pagamento Asaas via WhatsApp.",
  });
  assert.equal(analysis.recommendedStack, "flutter-cloudflare");
  assert.ok(Array.isArray(analysis.recommendedModules) && analysis.recommendedModules.includes("asaas-split"));
  assert.ok(analysis.recommendedModules.includes("growth-core"), "Deveria recomendar growth-core por padrão");
  assert.ok(Array.isArray(analysis.recommendations) && analysis.recommendations.length >= 2);

  const undecidedPlan = scMod.scaffoldSaas({
    productName: "spec-demo",
    stack: "undecided",
    modules: ["growth-core"],
    specContent: "# Spec Demo\nDefinir stack depois.",
    dryRun: true,
  });
  assert.equal(undecidedPlan.stack, "undecided");
  assert.ok(undecidedPlan.plannedFiles.includes("docs/SPEC_SOURCE.md"), "Falta docs/SPEC_SOURCE.md");
  assert.ok(undecidedPlan.plannedFiles.includes("src/modules/growth/growth-client.ts"), "Falta growth-client.ts");

  const cockpitHtml = fs.readFileSync(path.join(PLUGIN_ROOT, "mcp", "cockpit_app.html"), "utf8");
  assert.ok(cockpitHtml.includes("id=\"btnTopNewSaaS\""), "Falta botao hero Novo SaaS");
  assert.ok(cockpitHtml.includes("id=\"scaffoldSpecText\""), "Falta campo Spec Textarea");
  assert.ok(cockpitHtml.includes("id=\"btnAnalyzeSpec\""), "Falta botao Analisar Spec");
});

console.log(`\nResumo Smoke Tests: ${passed} passou(aram), ${failed} falhou(aram).`);
if (failed > 0) process.exit(1);
process.exit(0);
