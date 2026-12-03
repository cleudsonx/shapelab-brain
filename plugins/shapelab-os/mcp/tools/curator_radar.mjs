/**
 * ShapeLab Brain Curator Radar
 * Scans recent commits across fleet products and scores promotable cross-product patterns (0-10).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

export const BRAIN_CURATOR_RADAR_TOOL = {
  name: "brain_curator_radar",
  description:
    "Escaneia os últimos commits de todos os produtos da frota ShapeLab, filtra ruídos de sync e aplica a Rubrica 0-10 para sugerir padrões arquiteturais e vacinas prontos para promoção ao Brain central.",
  inputSchema: {
    type: "object",
    properties: {
      limitPerRepo: {
        type: "number",
        description: "Número de commits recentes por produto (padrão: 8).",
      },
      minScore: {
        type: "number",
        description: "Pontuação mínima para destacar como candidato promovível (padrão: 7).",
      },
    },
  },
};

const KEYWORDS_ARCH = [
  "rls",
  "webauthn",
  "passkey",
  "jws",
  "worm",
  "ota",
  "theme",
  "wcag",
  "dark",
  "cloudflare",
  "d1",
  "worker",
  "split",
  "asaas",
  "whatsapp",
  "finops",
  "cache",
  "preflight",
  "rbac",
  "lgpd",
  "auth",
  "security",
  "health",
  "fail-closed",
  "reverse trial",
  "escrow",
  "dual",
];

function scoreCommit(subject) {
  const s = subject.toLowerCase();
  let score = 4;
  if (/^(feat|fix|security|perf|refactor)\(/.test(s)) score += 2;
  let hits = 0;
  const matched = [];
  for (const kw of KEYWORDS_ARCH) {
    if (s.includes(kw)) {
      hits++;
      matched.push(kw);
    }
  }
  score += Math.min(4, hits * 1.5);
  return {
    score: Math.min(10, Math.round(score)),
    matchedKeywords: matched,
  };
}

function inferSkillDomain(matchedKeywords) {
  const joined = matchedKeywords.join(" ");
  if (/(rls|rbac|auth|webauthn|passkey|security|fail-closed)/.test(joined)) return "skills/security/";
  if (/(jws|worm|split|asaas|escrow)/.test(joined)) return "skills/payments/";
  if (/(ota|cache|preflight|cloudflare|worker|d1)/.test(joined)) return "skills/devops/";
  if (/(theme|wcag|dark)/.test(joined)) return "skills/ui/";
  if (/(whatsapp|reverse trial)/.test(joined)) return "skills/growth/";
  if (/(finops)/.test(joined)) return "skills/ai/";
  return "skills/sre/";
}

export function scanCuratorRadar({ limitPerRepo = 8, minScore = 7 } = {}) {
  const limit = Math.min(Math.max(Number(limitPerRepo) || 8, 1), 25);
  const threshold = Number(minScore) || 7;

  let productIds = [];
  try {
    const targetsPath = path.join(DEFAULT_BRAIN_ROOT, "memory", "fleet_targets.json");
    const parsed = JSON.parse(fs.readFileSync(targetsPath, "utf8"));
    productIds = (parsed?.targets || []).map((t) => t.productId).filter(Boolean);
  } catch {
    productIds = [];
  }

  let scannedRepos = 0;
  let totalCommitsScanned = 0;
  const candidates = [];

  for (const pid of productIds) {
    const prodPath = path.resolve(DEFAULT_BRAIN_ROOT, "..", pid);
    if (!fs.existsSync(path.join(prodPath, ".git"))) continue;
    scannedRepos++;
    try {
      const logOut = execFileSync(
        "git",
        ["log", "-n", String(limit), "--pretty=format:%h|%ad|%s", "--date=short"],
        { cwd: prodPath, encoding: "utf8" }
      ).trim();
      if (!logOut) continue;

      for (const line of logOut.split(/\r?\n/)) {
        const [hash, date, ...rest] = line.split("|");
        const subject = rest.join("|").trim();
        if (!subject) continue;
        if (/^chore\(shapelab\): sync/i.test(subject) || /^Merge /i.test(subject)) continue;

        totalCommitsScanned++;
        const { score, matchedKeywords } = scoreCommit(subject);
        candidates.push({
          productId: pid,
          hash,
          date,
          subject,
          score,
          promotable: score >= threshold,
          matchedKeywords,
          suggestedDomain: inferSkillDomain(matchedKeywords),
          recommendedAction: score >= threshold ? "Promover via brain_propose_lesson" : "Monitorar",
        });
      }
    } catch {
      // ignore repo without commits
    }
  }

  candidates.sort((a, b) => b.score - a.score || (b.date || "").localeCompare(a.date || ""));
  const topCandidates = candidates.slice(0, 15);
  const promotableCount = topCandidates.filter((c) => c.promotable).length;

  return {
    scannedRepos,
    totalCommitsScanned,
    minScore: threshold,
    promotableCount,
    candidates: topCandidates,
    summary: `Radar Curador escaneou ${scannedRepos} repositório(s) (${totalCommitsScanned} commits) e identificou ${promotableCount} padrão(ões) com score >= ${threshold}/10.`,
  };
}
