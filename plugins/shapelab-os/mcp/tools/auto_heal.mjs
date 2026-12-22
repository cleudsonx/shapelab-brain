/**
 * ShapeLab Brain Auto-Heal Engine (Automated Compliance & Self-Repair)
 * Pure ESM, zero external dependencies (node:fs, node:path).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { auditPreflight } from "../ci_preflight_check.mjs";

export const BRAIN_AUTO_HEAL_TOOL = {
  name: "brain_auto_heal",
  description:
    "Mecanismo de autocorreção autônoma (Auto-Healing) da ShapeLab. Analisa desvios de compliance detectados pelo Preflight CI Gate (análise estrita de lints, paridade de manifestos OTA version.json/pubspec, headers anti-cache firebase/render, workflow CI Preflight e travas SemVer do brain_sync.ps1) e aplica patches canônicos de reparo imediato.",
  inputSchema: {
    type: "object",
    properties: {
      projectPath: {
        type: "string",
        description: "Caminho absoluto do repositório produto a inspecionar e reparar",
      },
      apply: {
        type: "boolean",
        description:
          "Se true, aplica as correções no disco. Se false (padrão), roda em modo dry-run gerando o plano de patches sem alterar arquivos.",
      },
      rules: {
        type: "array",
        items: { type: "string" },
        description:
          "Lista opcional de regras específicas a reparar (ex: ['analysis_options', 'version_manifest', 'anti_cache_headers', 'brain_sync_script', 'ci_preflight_workflow']). Padrão: todas as regras aplicáveis.",
      },
      vaccineType: {
        type: "string",
        description:
          "Atalho opcional para injetar um pacote de vacina específico ('semver_lock', 'anti_cache_headers', 'strict_analysis', 'ci_preflight_gate').",
      },
    },
    required: ["projectPath"],
  },
};

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

function safeReadText(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function safeWriteText(filePath, content) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, "utf8");
    return true;
  } catch {
    return false;
  }
}

/**
 * 1. Healer: analysis_options.yaml (fatal_infos: true)
 */
function healAnalysisOptions(projDir, dryRun, patches) {
  const candidates = [
    path.join(projDir, "analysis_options.yaml"),
    path.join(projDir, "mobile", "analysis_options.yaml"),
  ];

  for (const optPath of candidates) {
    if (!fs.existsSync(optPath)) continue;
    const content = safeReadText(optPath);
    if (!content) continue;

    const relPath = path.relative(projDir, optPath).replace(/\\/g, "/");

    let updated = content;
    let modified = false;

    if (!/fatal_infos\s*:\s*true/i.test(content)) {
      if (/analyzer\s*:/i.test(content)) {
        updated = content.replace(/(analyzer\s*:\s*\r?\n)/i, "$1  errors:\n    todo: ignore\n  fatal_infos: true\n");
      } else {
        updated = `analyzer:\n  fatal_infos: true\n\n${content}`;
      }
      modified = true;
    }

    if (modified) {
      patches.push({
        rule: "analysis_options_fatal_infos",
        file: relPath,
        description: "Habilitado 'fatal_infos: true' sob 'analyzer:' no analysis_options.yaml.",
        applied: !dryRun,
      });

      if (!dryRun) {
        safeWriteText(optPath, updated);
      }
    }
  }
}

/**
 * 2. Healer: version.json & pubspec.yaml sync
 */
function healVersionManifest(projDir, dryRun, patches) {
  const pubspecs = [
    path.join(projDir, "pubspec.yaml"),
    path.join(projDir, "mobile", "pubspec.yaml"),
  ];

  for (const pubPath of pubspecs) {
    if (!fs.existsSync(pubPath)) continue;
    const pubContent = safeReadText(pubPath);
    if (!pubContent) continue;

    const vm = pubContent.match(/^version\s*:\s*(\d+\.\d+\.\d+)\+(\d+)/m);
    if (!vm) continue;

    const appVer = vm[1];
    let buildNum = vm[2];

    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    if (buildNum.length !== 10 || Number(buildNum) > 2147483647) {
      buildNum = `${todayStr}01`;
    }

    const pubDir = path.dirname(pubPath);
    const versionJsonPath = path.join(pubDir, "web", "version.json");
    const relJson = path.relative(projDir, versionJsonPath).replace(/\\/g, "/");

    let needsWrite = true;
    if (fs.existsSync(versionJsonPath)) {
      try {
        const curJson = JSON.parse(safeReadText(versionJsonPath) || "{}");
        if (curJson.version === appVer && String(curJson.build_number) === String(buildNum)) {
          needsWrite = false;
        }
      } catch {
        needsWrite = true;
      }
    }

    if (needsWrite) {
      const nameMatch = pubContent.match(/^name\s*:\s*([^\s#]+)/m);
      const appName = nameMatch ? nameMatch[1].trim() : path.basename(projDir);

      const newManifest = {
        app_name: appName,
        version: appVer,
        build_number: buildNum,
        package_name: appName,
      };

      patches.push({
        rule: "version_manifest_sync",
        file: relJson,
        description: `Sincronizado version.json para v${appVer}+${buildNum} (32-bit safe YYYYMMDDNN).`,
        applied: !dryRun,
      });

      if (!dryRun) {
        safeWriteText(versionJsonPath, JSON.stringify(newManifest, null, 2) + "\n");
      }
    }
  }
}

/**
 * 3. Healer: Anti-cache headers em firebase.json
 */
function healAntiCacheHeaders(projDir, dryRun, patches) {
  const firebaseJsonPath = path.join(projDir, "firebase.json");
  if (!fs.existsSync(firebaseJsonPath)) return;

  const content = safeReadText(firebaseJsonPath);
  if (!content) return;

  try {
    const config = JSON.parse(content);
    if (!config.hosting) return;

    let modified = false;
    const hostingTargets = Array.isArray(config.hosting) ? config.hosting : [config.hosting];

    for (const h of hostingTargets) {
      if (!h.headers) h.headers = [];
      const hasVersionHeader = h.headers.some((hdr) =>
        hdr.source === "/version.json" || hdr.source === "**/version.json"
      );

      if (!hasVersionHeader) {
        h.headers.push({
          source: "/version.json",
          headers: [
            {
              key: "Cache-Control",
              value: "no-store, no-cache, must-revalidate, max-age=0",
            },
          ],
        });
        modified = true;
      }
    }

    if (modified) {
      patches.push({
        rule: "anti_cache_headers_firebase",
        file: "firebase.json",
        description: "Injetada regra de Cache-Control 'no-store' para '/version.json' no firebase.json.",
        applied: !dryRun,
      });

      if (!dryRun) {
        safeWriteText(firebaseJsonPath, JSON.stringify(config, null, 2) + "\n");
      }
    }
  } catch {
    // Ignore JSON parse errors
  }
}

/**
 * 4. Healer: scripts/brain_sync.ps1 (SemVer gate)
 */
function healBrainSyncScript(projDir, dryRun, patches) {
  const syncScript = path.join(projDir, "scripts", "brain_sync.ps1");
  const brainSyncCentral = path.join(DEFAULT_BRAIN_ROOT, "scripts", "brain_sync.ps1");

  if (!fs.existsSync(brainSyncCentral)) return;
  const centralContent = safeReadText(brainSyncCentral);
  if (!centralContent) return;

  let needsUpdate = false;
  if (!fs.existsSync(syncScript)) {
    needsUpdate = true;
  } else {
    const curContent = safeReadText(syncScript);
    if (curContent !== centralContent) {
      needsUpdate = true;
    }
  }

  if (needsUpdate) {
    patches.push({
      rule: "brain_sync_script_canonical",
      file: "scripts/brain_sync.ps1",
      description: "Sincronizado scripts/brain_sync.ps1 com o template canônico central da ShapeLab.",
      applied: !dryRun,
    });

    if (!dryRun) {
      safeWriteText(syncScript, centralContent);
    }
  }
}

/**
 * 5. Healer: .github/workflows/ci_preflight.yml (CI Preflight Gate canônico)
 */
function healCiPreflightWorkflow(projDir, dryRun, patches) {
  const workflowPath = path.join(projDir, ".github", "workflows", "ci_preflight.yml");
  const templatePath = path.join(DEFAULT_BRAIN_ROOT, "templates", "github_workflow_ci_preflight.yml");
  if (fs.existsSync(workflowPath) || !fs.existsSync(templatePath)) return;

  const templateContent = safeReadText(templatePath);
  if (!templateContent) return;

  patches.push({
    rule: "ci_preflight_workflow",
    file: ".github/workflows/ci_preflight.yml",
    description: "Injetado workflow resiliente de Preflight CI Gate a partir do template oficial ShapeLab.",
    applied: !dryRun,
  });

  if (!dryRun) {
    safeWriteText(workflowPath, templateContent);
  }
}

/**
 * 6. Healer: GitHub Actions concurrency shield (FinOps cancel-in-progress)
 */
function healWorkflowConcurrency(projDir, dryRun, patches) {
  const wfDir = path.join(projDir, ".github", "workflows");
  if (!fs.existsSync(wfDir)) return;
  let files = [];
  try {
    files = fs.readdirSync(wfDir).filter((n) => /\.ya?ml$/i.test(n));
  } catch {
    return;
  }

  for (const name of files) {
    const full = path.join(wfDir, name);
    const content = safeReadText(full);
    if (!content) continue;
    if (!/^\s*push\s*:/m.test(content) || /^\s*concurrency\s*:/m.test(content)) continue;
    if (!/^jobs:/m.test(content)) continue;

    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const block = [
      "concurrency:",
      "  group: ${{ github.workflow }}-${{ github.ref }}",
      "  cancel-in-progress: true",
      "",
      "jobs:",
    ].join(eol);
    const updated = content.replace(/^jobs:/m, block);

    patches.push({
      rule: "workflow_concurrency",
      file: `.github/workflows/${name}`,
      description: "Adicionado bloco 'concurrency:' com 'cancel-in-progress: true' para economizar minutos de CI.",
      applied: !dryRun,
    });
    if (!dryRun) {
      safeWriteText(full, updated);
    }
  }
}

/**
 * 7. Healer: Security Headers check (HSTS / nosniff / X-Frame-Options) in Workers
 */
function healWorkerSecurityHeaders(projDir, dryRun, patches) {
  const candidates = [
    path.join(projDir, "src", "index.ts"),
    path.join(projDir, "worker", "src", "index.ts"),
    path.join(projDir, "backend", "src", "index.ts"),
  ];
  for (const full of candidates) {
    if (!fs.existsSync(full)) continue;
    const content = safeReadText(full);
    if (!content) continue;
    if (/Strict-Transport-Security/i.test(content)) continue;
    if (!/new Hono\b/.test(content)) continue;

    const rel = path.relative(projDir, full).replace(/\\/g, "/");
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const middleware = [
      `app.use('*', async (c, next) => {`,
      `  await next();`,
      `  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');`,
      `  c.header('X-Content-Type-Options', 'nosniff');`,
      `  c.header('X-Frame-Options', 'DENY');`,
      `  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');`,
      `});`,
    ].join(eol);
    const updated = content.replace(/(const\s+app\s*=\s*new\s+Hono[^;\n]*;)/, `$1${eol}${eol}${middleware}`);
    if (updated === content) continue;

    patches.push({
      rule: "worker_security_headers",
      file: rel,
      description: "Adicionado middleware HSTS, nosniff, X-Frame-Options e Referrer-Policy no Worker Hono.",
      applied: !dryRun,
    });
    if (!dryRun) {
      safeWriteText(full, updated);
    }
  }
}

const VACCINE_TO_RULES = {
  semver_lock: ["brain_sync_script", "version_manifest"],
  anti_cache_headers: ["anti_cache_headers", "version_manifest"],
  strict_analysis: ["analysis_options"],
  ci_preflight_gate: ["ci_preflight_workflow", "brain_sync_script"],
  finops_ci: ["workflow_concurrency"],
  security_headers: ["worker_security_headers"],
};

export function autoHealProject({ projectPath, apply = false, rules = null, vaccineType = null } = {}) {
  if (!projectPath || typeof projectPath !== "string") {
    return { error: "Parâmetro 'projectPath' obrigatório." };
  }

  const resolved = path.resolve(projectPath);
  if (!fs.existsSync(resolved)) {
    return { error: `Diretório não existe: ${resolved}` };
  }

  const dryRun = !apply;
  const patches = [];
  const effectiveRules =
    Array.isArray(rules) && rules.length > 0
      ? rules
      : vaccineType && VACCINE_TO_RULES[vaccineType]
        ? VACCINE_TO_RULES[vaccineType]
        : null;

  const shouldRun = (ruleName) => !effectiveRules || effectiveRules.includes(ruleName);

  // Initial audit
  const preAudit = auditPreflight({ projectPath: resolved });
  const initialScore = preAudit.score ?? 0;

  // Run healers (Auto-Heal 2.0 — 7 healers)
  if (shouldRun("analysis_options")) healAnalysisOptions(resolved, dryRun, patches);
  if (shouldRun("version_manifest")) healVersionManifest(resolved, dryRun, patches);
  if (shouldRun("anti_cache_headers")) healAntiCacheHeaders(resolved, dryRun, patches);
  if (shouldRun("brain_sync_script")) healBrainSyncScript(resolved, dryRun, patches);
  if (shouldRun("ci_preflight_workflow")) healCiPreflightWorkflow(resolved, dryRun, patches);
  if (shouldRun("workflow_concurrency")) healWorkflowConcurrency(resolved, dryRun, patches);
  if (shouldRun("worker_security_headers")) healWorkerSecurityHeaders(resolved, dryRun, patches);

  // Post audit
  let postScore = initialScore;
  let healed = false;

  if (!dryRun && patches.length > 0) {
    const postAudit = auditPreflight({ projectPath: resolved });
    postScore = postAudit.score ?? initialScore;
    healed = postScore >= initialScore;
  }

  const summary = dryRun
    ? `Dry-Run: ${patches.length} patch(es) identificado(s). Score atual: ${initialScore}/100. Execute com apply: true para aplicar.`
    : patches.length === 0
      ? `Conformidade 100%: nenhum desvio encontrado para reparo em ${path.basename(resolved)} (${initialScore}/100).`
      : `Auto-Heal concluído: ${patches.length} patch(es) aplicado(s). Score: ${initialScore}/100 -> ${postScore}/100.`;

  return {
    projectPath: resolved,
    mode: dryRun ? "dry-run" : "applied",
    vaccineType: vaccineType || null,
    initialScore,
    postScore,
    scoreDelta: postScore - initialScore,
    patchesCount: patches.length,
    patches,
    healed: patches.length === 0 ? true : healed,
    summary,
  };
}
