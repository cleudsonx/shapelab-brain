/**
 * ShapeLab Truth-Driven Matrix Reconciler & Session Pulse Generator (Zero-Deps ESM)
 * Scans real source code across all fleet products (from memory/fleet_targets.json)
 * to verify active vaccines and generate ultra-fast .shapelab_pulse.json briefings (<80ms read).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "build",
  ".venv",
  "venv",
  ".dart_tool",
  "__pycache__",
  ".mypy_cache",
  ".pytest_cache",
  "dist",
  ".next",
  ".wrangler",
  ".shapelab",
  "Pods",
  ".gradle",
]);

const TEXT_EXTS = new Set([
  ".py", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".dart", ".sql",
  ".json", ".jsonc", ".toml", ".yaml", ".yml", ".html", ".md",
]);

const MAX_FILES_PER_PRODUCT = 600;
const MAX_FILE_BYTES = 192 * 1024;

export const VACCINE_PROBES = [
  {
    id: "growth_core",
    skill: "skills/growth/growth_core_integration.md",
    label: "Growth Core HMAC Telemetry",
    pattern: /GROWTH_CORE_HMAC_SECRET|growth-core\.shapelab\.ia\.br|\/v1\/events/i,
  },
  {
    id: "auth_guard",
    skill: "skills/security/auth_anti_takeover.md",
    label: "Auth / RBAC / PBKDF2 Guard",
    pattern: /PBKDF2|argon2|_guard\.ts|require_role|verifyJwt|rbac|fail-closed/i,
  },
  {
    id: "webauthn",
    skill: "skills/security/auth_anti_takeover.md#6",
    label: "WebAuthn L3 Passkeys",
    pattern: /webauthn|passkey|signCount|cbor-webauthn/i,
  },
  {
    id: "payments_jws",
    skill: "skills/payments/asaas_split.md",
    label: "Asaas Split / JWS / WORM",
    pattern: /asaas|JWS|worm_ledger|audit_logs|escrow/i,
  },
  {
    id: "rls_tenant",
    skill: "skills/backend/supabase_rls.md",
    label: "Multi-Tenant RLS",
    pattern: /ENABLE ROW LEVEL SECURITY|CREATE POLICY|tenant_id|organization_id/i,
  },
  {
    id: "whatsapp_dual",
    skill: "skills/growth/whatsapp_dual_channel.md",
    label: "WhatsApp Dual-Channel",
    pattern: /whatsapp_dual|evolution|graph\.facebook\.com.*messages/i,
  },
  {
    id: "ota_versioning",
    skill: "skills/devops/versioning_and_ota_update.md",
    label: "OTA YYYYMMDDNN / SemVer",
    pattern: /version\.json|update_version\.dart|build_number|YYYYMMDDNN/i,
  },
  {
    id: "hsts_csp",
    skill: "skills/sre/observability_crash_shield_and_backup.md",
    label: "Security Headers (HSTS/CSP)",
    pattern: /Strict-Transport-Security|Content-Security-Policy|healthz|readyz/i,
  },
];

function collectFiles(rootDir) {
  const files = [];
  const stack = [rootDir];
  while (stack.length > 0 && files.length < MAX_FILES_PER_PRODUCT) {
    const cur = stack.pop();
    let entries = [];
    try {
      entries = fs.readdirSync(cur, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) stack.push(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (TEXT_EXTS.has(ext)) {
          files.push(full);
          if (files.length >= MAX_FILES_PER_PRODUCT) break;
        }
      }
    }
  }
  return files;
}

function loadFleetTargets(brainRoot) {
  const targetsPath = path.join(brainRoot, "memory", "fleet_targets.json");
  try {
    const parsed = JSON.parse(fs.readFileSync(targetsPath, "utf8"));
    if (Array.isArray(parsed?.targets)) return parsed.targets;
  } catch {
    // fallback
  }
  return [];
}

function scanSingleProductCode(prodPath, centralVersion) {
  const files = collectFiles(prodPath);
  const found = {};
  for (const probe of VACCINE_PROBES) {
    found[probe.id] = { detected: false, file: null };
  }

  for (const file of files) {
    let stat;
    try {
      stat = fs.statSync(file);
      if (stat.size > MAX_FILE_BYTES) continue;
    } catch {
      continue;
    }
    let content = "";
    try {
      content = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const rel = path.relative(prodPath, file).replace(/\\/g, "/");

    for (const probe of VACCINE_PROBES) {
      if (found[probe.id].detected) continue;
      if (probe.pattern.test(content)) {
        found[probe.id] = { detected: true, file: rel };
      }
    }
    if (Object.values(found).every((v) => v.detected)) break;
  }

  const subVerPath = path.join(prodPath, ".shapelab", "VERSION");
  const localBrainVersion = fs.existsSync(subVerPath)
    ? fs.readFileSync(subVerPath, "utf8").trim()
    : null;

  const detectedCount = Object.values(found).filter((v) => v.detected).length;
  const coveragePct = Math.round((detectedCount / VACCINE_PROBES.length) * 100);

  const alerts = [];
  if (localBrainVersion && centralVersion && localBrainVersion !== centralVersion) {
    alerts.push({
      severity: "MEDIUM",
      code: "BRAIN_SYNC_DRIFT",
      message: `.shapelab em v${localBrainVersion} (central v${centralVersion}).`,
      fixHint: "Rode scripts/brain_sync.ps1 -Mode pull",
    });
  }
  if (!found.growth_core.detected) {
    alerts.push({
      severity: "LOW",
      code: "GROWTH_CORE_MISSING",
      message: "Nenhuma referência a GROWTH_CORE_HMAC_SECRET ou /v1/events encontrada no código.",
      fixHint: "Integre skills/growth/growth_core_integration.md",
    });
  }
  if (!found.hsts_csp.detected) {
    alerts.push({
      severity: "MEDIUM",
      code: "SECURITY_HEADERS_MISSING",
      message: "Sem headers HSTS/CSP ou endpoints /healthz|/readyz detectados.",
      fixHint: "Aplique vacina de observabilidade & security headers",
    });
  }

  return {
    scannedFiles: files.length,
    localBrainVersion,
    detectedCount,
    totalProbes: VACCINE_PROBES.length,
    coveragePct,
    probes: found,
    alerts,
  };
}

export function reconcileFleetMatrix({
  brainRoot = DEFAULT_BRAIN_ROOT,
  writePulse = false,
} = {}) {
  const versionPath = path.join(brainRoot, "VERSION");
  const centralVersion = fs.existsSync(versionPath)
    ? fs.readFileSync(versionPath, "utf8").trim()
    : "unknown";
  const targets = loadFleetTargets(brainRoot);
  const workspaceBase = path.dirname(brainRoot);
  const products = [];

  for (const t of targets) {
    const pid = t.productId;
    const prodPath = path.join(workspaceBase, pid);
    if (!fs.existsSync(prodPath)) {
      products.push({ productId: pid, name: t.name, exists: false, coveragePct: 0, alerts: [] });
      continue;
    }

    const scan = scanSingleProductCode(prodPath, centralVersion);
    const pulseObj = {
      generatedAt: new Date().toISOString(),
      productId: pid,
      centralVersion,
      localBrainVersion: scan.localBrainVersion,
      coveragePct: scan.coveragePct,
      alertsCount: scan.alerts.length,
      alerts: scan.alerts,
    };

    if (writePulse) {
      try {
        const pulseDir = path.join(prodPath, ".shapelab");
        if (fs.existsSync(pulseDir)) {
          fs.writeFileSync(
            path.join(pulseDir, ".shapelab_pulse.json"),
            JSON.stringify(pulseObj, null, 2) + "\n",
            "utf8"
          );
        }
      } catch {
        // ignore write failure on readonly dirs
      }
    }

    products.push({
      productId: pid,
      name: t.name,
      exists: true,
      ...scan,
    });
  }

  const existing = products.filter((p) => p.exists);
  const avgCoverage =
    existing.length > 0
      ? Math.round(existing.reduce((s, p) => s + p.coveragePct, 0) / existing.length)
      : 0;

  return {
    generatedAt: new Date().toISOString(),
    centralVersion,
    totalTargets: targets.length,
    scannedProducts: existing.length,
    avgCoveragePct: avgCoverage,
    products,
    summary: `Matriz Viva: ${existing.length}/${targets.length} produtos escaneados no código real (cobertura média factual: ${avgCoverage}%).`,
  };
}

export const BRAIN_MATRIX_RECONCILE_TOOL = {
  name: "brain_matrix_reconcile",
  description:
    "Reconcilia a matriz de vacinas escaneando o código-fonte REAL de todos os produtos da frota (truth-driven). Opcionalmente grava .shapelab/.shapelab_pulse.json em cada repo para o hook session_start.ps1 (<80ms).",
  inputSchema: {
    type: "object",
    properties: {
      writePulse: {
        type: "boolean",
        description: "Se true, grava .shapelab/.shapelab_pulse.json nos repositórios irmãos.",
      },
    },
  },
};
