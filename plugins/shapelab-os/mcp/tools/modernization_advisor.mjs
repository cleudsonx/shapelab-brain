/**
 * ShapeLab Modernization & FinOps Advisor (Zero-Deps ESM)
 * Detects orphan configs, CONFIGURE_VIA placeholders, stale Cloudflare compatibility_date,
 * paid GitHub Actions cron triggers, missing concurrency shields, and drift across the fleet.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

export const BRAIN_MODERNIZATION_ADVISOR_TOOL = {
  name: "brain_modernization_advisor",
  description:
    "Analisa oportunidades de modernização e economia (custo zero) em um produto ou em toda a frota ShapeLab: configs wrangler órfãos/placeholders, compatibility_date defasada, crons pagos em GitHub Actions e ausência de concurrency.",
  inputSchema: {
    type: "object",
    properties: {
      productId: {
        type: "string",
        description: "ID opcional de um produto específico (ex.: 'Smart-EV-Hub'). Se omitido, analisa toda a frota.",
      },
      staleDaysThreshold: {
        type: "number",
        description: "Dias para considerar compatibility_date defasada (padrão: 180).",
      },
    },
  },
};

function findWranglerFiles(prodPath) {
  const candidates = [
    path.join(prodPath, "wrangler.jsonc"),
    path.join(prodPath, "wrangler.toml"),
    path.join(prodPath, "deploy", "cloudflare", "wrangler.jsonc"),
    path.join(prodPath, "deploy", "cloudflare", "wrangler.toml"),
    path.join(prodPath, "apps", "edge", "wrangler.jsonc"),
    path.join(prodPath, "infra", "cockpit-edge", "wrangler.jsonc"),
  ];
  return candidates.filter((f) => fs.existsSync(f));
}

function inspectProduct(prodPath, pid, staleDaysThreshold) {
  const findings = [];
  const nowMs = Date.now();

  // 1. Wrangler configs (placeholders, órfãos, compatibility_date)
  for (const wf of findWranglerFiles(prodPath)) {
    const rel = path.relative(prodPath, wf).replace(/\\/g, "/");
    let raw = "";
    try {
      raw = fs.readFileSync(wf, "utf8");
    } catch {
      continue;
    }

    if (/CONFIGURE_VIA_[A-Z0-9_]+/.test(raw)) {
      findings.push({
        productId: pid,
        severity: "HIGH",
        category: "CONFIG_PLACEHOLDER",
        file: rel,
        title: "Placeholder de provisionamento não resolvido",
        recommendation: "Remova o arquivo se for órfão de scaffold ou substitua pelo ID real (ex.: wrangler d1 create).",
        oneClickEligible: false,
      });
    }

    const mainMatch = raw.match(/"main"\s*:\s*"([^"]+)"/) || raw.match(/^\s*main\s*=\s*"([^"]+)"/m);
    if (mainMatch) {
      const entryPath = path.resolve(path.dirname(wf), mainMatch[1]);
      if (!fs.existsSync(entryPath)) {
        findings.push({
          productId: pid,
          severity: "HIGH",
          category: "ORPHAN_CONFIG",
          file: rel,
          title: `Config Wrangler órfão (entrypoint '${mainMatch[1]}' ausente)`,
          recommendation: "Remova este arquivo órfão para eliminar falsos positivos em auditorias.",
          oneClickEligible: true,
        });
      }
    }

    const dateMatch = raw.match(/compatibility_date["']?\s*[:=]\s*["'](\d{4}-\d{2}-\d{2})["']/);
    if (dateMatch) {
      const dt = Date.parse(dateMatch[1]);
      if (!Number.isNaN(dt)) {
        const ageDays = Math.floor((nowMs - dt) / (1000 * 60 * 60 * 24));
        if (ageDays > staleDaysThreshold) {
          findings.push({
            productId: pid,
            severity: "LOW",
            category: "STALE_COMPAT_DATE",
            file: rel,
            title: `compatibility_date com ${ageDays} dias (${dateMatch[1]})`,
            recommendation: "Atualize compatibility_date para aproveitar melhorias recentes de runtime do Cloudflare Workers.",
            oneClickEligible: true,
          });
        }
      }
    }
  }

  // 2. GitHub Workflows FinOps (cron pago & concurrency shield)
  const wfDir = path.join(prodPath, ".github", "workflows");
  if (fs.existsSync(wfDir)) {
    let entries = [];
    try {
      entries = fs.readdirSync(wfDir).filter((n) => /\.ya?ml$/i.test(n));
    } catch {
      entries = [];
    }
    for (const name of entries) {
      const full = path.join(wfDir, name);
      const rel = `.github/workflows/${name}`;
      let yml = "";
      try {
        yml = fs.readFileSync(full, "utf8");
      } catch {
        continue;
      }

      if (/^\s*schedule\s*:/m.test(yml) || /^\s*-\s*cron\s*:/m.test(yml)) {
        findings.push({
          productId: pid,
          severity: "MEDIUM",
          category: "FINOPS_CRON_CI",
          file: rel,
          title: "Workflow com cron agendado consumindo minutos do GitHub Actions",
          recommendation: "Migre a execução periódica para Cloudflare Worker Cron Trigger (free tier) e deixe o workflow apenas em workflow_dispatch.",
          oneClickEligible: true,
        });
      }

      if (/^\s*push\s*:/m.test(yml) && !/^\s*concurrency\s*:/m.test(yml)) {
        findings.push({
          productId: pid,
          severity: "LOW",
          category: "FINOPS_NO_CONCURRENCY",
          file: rel,
          title: "Workflow sem bloco 'concurrency:' (cancel-in-progress)",
          recommendation: "Adicione concurrency + cancel-in-progress: true para evitar runs duplicados consumindo cota.",
          oneClickEligible: true,
        });
      }
    }
  }

  return findings;
}

export function runModernizationAdvisor({
  productId = null,
  staleDaysThreshold = 180,
  brainRoot = DEFAULT_BRAIN_ROOT,
} = {}) {
  const workspaceBase = path.dirname(brainRoot);
  let targetIds = ["shapelab-brain"];

  try {
    const targetsPath = path.join(brainRoot, "memory", "fleet_targets.json");
    const parsed = JSON.parse(fs.readFileSync(targetsPath, "utf8"));
    for (const t of parsed?.targets || []) {
      if (t?.productId && !targetIds.includes(t.productId)) {
        targetIds.push(t.productId);
      }
    }
  } catch {
    // keep default
  }

  if (productId && typeof productId === "string") {
    targetIds = targetIds.filter((id) => id === productId.trim());
  }

  const allFindings = [];
  let scanned = 0;

  for (const id of targetIds) {
    const dir = id === "shapelab-brain" ? brainRoot : path.join(workspaceBase, id);
    if (!fs.existsSync(dir)) continue;
    scanned++;
    allFindings.push(...inspectProduct(dir, id, Number(staleDaysThreshold) || 180));
  }

  const sevRank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  allFindings.sort((a, b) => (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9));

  const highCount = allFindings.filter((f) => f.severity === "HIGH").length;
  const mediumCount = allFindings.filter((f) => f.severity === "MEDIUM").length;
  const oneClickCount = allFindings.filter((f) => f.oneClickEligible).length;

  return {
    scannedRepos: scanned,
    totalFindings: allFindings.length,
    highCount,
    mediumCount,
    oneClickCount,
    findings: allFindings,
    summary: `Modernization Advisor analisou ${scanned} repo(s): ${allFindings.length} oportunidade(s) (${highCount} alta, ${mediumCount} média, ${oneClickCount} elegível(is) para 1-clique).`,
  };
}
