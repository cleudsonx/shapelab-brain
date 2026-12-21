/**
 * ShapeLab FinOps & GitHub Actions Quota Inspector
 * Checks GitHub Actions run usage, estimates monthly minutes, and checks CI Budget Shields.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

export const BRAIN_FINOPS_QUOTA_TOOL = {
  name: "brain_finops_quota",
  description:
    "Consulta o uso mensal do GitHub Actions em todos os repositórios da frota ShapeLab (via gh api), calcula minutos estimados no mês corrente, identifica falhas recentes e verifica se todos os workflows possuem paths-ignore e proteção contra cron.",
  inputSchema: {
    type: "object",
    properties: {
      owner: {
        type: "string",
        description: "Conta ou organização GitHub (padrão: 'cleudsonx').",
      },
      monthlyBudgetMinutes: {
        type: "number",
        description: "Teto mensal de minutos para cálculo de % e alertas (padrão: 2000).",
      },
      runsPerRepo: {
        type: "number",
        description: "Quantidade de runs recentes a inspecionar por repositório (padrão: 20).",
      },
    },
  },
};

function loadFleetRepoIds() {
  const repos = ["shapelab-brain"];
  try {
    const targetsPath = path.join(DEFAULT_BRAIN_ROOT, "memory", "fleet_targets.json");
    const parsed = JSON.parse(fs.readFileSync(targetsPath, "utf8"));
    for (const t of parsed?.targets || []) {
      if (t?.productId && !repos.includes(t.productId)) repos.push(t.productId);
    }
  } catch {
    // fallback
  }
  return repos;
}

function checkLocalCiShield(repoId) {
  if (repoId === "shapelab-brain") return { safe: true, note: "Brain central" };
  const prodPath = path.resolve(DEFAULT_BRAIN_ROOT, "..", repoId);
  const wfDir = path.join(prodPath, ".github", "workflows");
  if (!fs.existsSync(wfDir)) return { safe: true, note: "Sem workflows locais" };

  const syncWf = path.join(wfDir, "brain_sync.yml");
  if (fs.existsSync(syncWf)) {
    const yml = fs.readFileSync(syncWf, "utf8");
    if (/^\s*schedule\s*:/m.test(yml) || /^\s*-\s*cron\s*:/m.test(yml)) {
      return { safe: false, note: "Cron ativo em brain_sync.yml" };
    }
  }

  const preWf = path.join(wfDir, "ci_preflight.yml");
  if (fs.existsSync(preWf)) {
    const yml = fs.readFileSync(preWf, "utf8");
    const hasIgnore = yml.includes("'.shapelab'") || yml.includes('".shapelab"');
    if (!hasIgnore && /^\s*push\s*:/m.test(yml)) {
      return { safe: false, note: "Falta ignore '.shapelab'" };
    }
  }
  return { safe: true, note: "CI Shield OK" };
}

export async function checkFinopsQuota({
  owner = process.env.SHAPELAB_GITHUB_OWNER || "cleudsonx",
  monthlyBudgetMinutes = 2000,
  runsPerRepo = 20,
} = {}) {
  const cleanOwner = String(owner || "cleudsonx").trim();
  const budget = Number(monthlyBudgetMinutes) > 0 ? Number(monthlyBudgetMinutes) : 2000;
  const perPage = Math.min(Math.max(Number(runsPerRepo) || 20, 1), 50);
  const currentMonthPrefix = new Date().toISOString().slice(0, 7); // YYYY-MM

  let officialBilling = null;
  let billingScopeTip = null;
  try {
    const rawBilling = execFileSync("gh", ["api", `/users/${cleanOwner}/settings/billing/actions`], {
      encoding: "utf8",
      timeout: 8000,
    });
    officialBilling = JSON.parse(rawBilling);
  } catch {
    billingScopeTip =
      "O endpoint oficial de billing exige escopo 'user' no gh CLI (`gh auth refresh -h github.com -s user`). Minutos abaixo estimados via histórico real de runs.";
  }

  const repos = loadFleetRepoIds();
  const repoStats = [];
  let totalEstimatedMinutes = 0;
  let totalRunsThisMonth = 0;

  for (const repo of repos) {
    const shield = checkLocalCiShield(repo);
    try {
      const raw = execFileSync("gh", ["api", `/repos/${cleanOwner}/${repo}/actions/runs?per_page=${perPage}`], {
        encoding: "utf8",
        timeout: 10000,
      });
      const parsed = JSON.parse(raw);
      const runs = Array.isArray(parsed.workflow_runs) ? parsed.workflow_runs : [];
      const monthRuns = runs.filter((r) => String(r.created_at || "").startsWith(currentMonthPrefix));
      let estMins = 0;
      let successCount = 0;
      let failureCount = 0;
      for (const r of monthRuns) {
        if (r.conclusion === "success") successCount++;
        else if (r.conclusion === "failure") failureCount++;
        const startRef = r.run_started_at || r.created_at;
        if (startRef && r.updated_at) {
          const ms = Math.max(0, Date.parse(r.updated_at) - Date.parse(startRef));
          estMins += Math.min(360, Math.max(1, Math.ceil(ms / 60000)));
        } else {
          estMins += 1;
        }
      }
      totalEstimatedMinutes += estMins;
      totalRunsThisMonth += monthRuns.length;

      const latest = runs[0];
      repoStats.push({
        repo,
        totalRuns: parsed.total_count ?? runs.length,
        runsThisMonth: monthRuns.length,
        successCount,
        failureCount,
        estimatedMinutes: estMins,
        lastRun: latest
          ? {
              name: latest.name,
              status: latest.status,
              conclusion: latest.conclusion,
              createdAt: latest.created_at,
            }
          : null,
        ciShield: shield,
      });
    } catch (err) {
      repoStats.push({
        repo,
        totalRuns: 0,
        runsThisMonth: 0,
        successCount: 0,
        failureCount: 0,
        estimatedMinutes: 0,
        lastRun: null,
        ciShield: shield,
        error: (err.stderr || err.message || "Falha ao consultar gh api").toString().split(/\r?\n/)[0],
      });
    }
  }

  const effectiveMinutes = officialBilling?.total_minutes_used ?? totalEstimatedMinutes;
  const budgetUsedPct = Number(((effectiveMinutes / budget) * 100).toFixed(1));
  const alertLevel = budgetUsedPct >= 80 ? "CRITICAL" : budgetUsedPct >= 60 ? "WARNING" : "OK";

  return {
    owner: cleanOwner,
    month: currentMonthPrefix,
    monthlyBudgetMinutes: budget,
    totalRunsThisMonth,
    totalEstimatedMinutes,
    officialBilling,
    billingScopeTip,
    budgetUsedPct,
    alertLevel,
    repos: repoStats,
    summary: `FinOps CI (${currentMonthPrefix}): ${effectiveMinutes} min estimados (${budgetUsedPct}% de ${budget} min) em ${repos.length} repositórios — Alerta: ${alertLevel}.`,
  };
}
