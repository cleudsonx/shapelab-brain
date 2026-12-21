/**
 * ShapeLab Fleet Broadcast Engine
 * Applies auto-heal rules or Brain vaccines across all fleet repositories in one pass.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { autoHealProject } from "./auto_heal.mjs";

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

export const BRAIN_FLEET_BROADCAST_TOOL = {
  name: "brain_fleet_broadcast",
  description:
    "Dispara vacinação ou Auto-Heal em massa (Fleet Broadcast) em todos os produtos registrados da frota ShapeLab em uma única execução, com suporte a dry-run, commit [skip ci] opcional e push.",
  inputSchema: {
    type: "object",
    properties: {
      vaccineType: {
        type: "string",
        enum: ["auto_heal_all", "semver_lock", "anti_cache_headers", "strict_analysis", "ci_preflight_gate"],
        description: "Vacina ou Modo de Cura em massa (padrão: 'auto_heal_all').",
      },
      products: {
        type: "array",
        items: { type: "string" },
        description: "Lista opcional de productIds da frota. Se omitido, aplica a toda a frota.",
      },
      apply: {
        type: "boolean",
        description: "Se false (padrão), executa em dry-run sem alterar arquivos nos repositórios.",
      },
      autoCommit: {
        type: "boolean",
        description: "Quando apply=true, cria commit local com [skip ci] se houver alterações.",
      },
      push: {
        type: "boolean",
        description: "Quando apply=true e autoCommit=true, envia para origin/main.",
      },
    },
  },
};

function loadFleetTargetsList() {
  try {
    const targetsPath = path.join(DEFAULT_BRAIN_ROOT, "memory", "fleet_targets.json");
    const parsed = JSON.parse(fs.readFileSync(targetsPath, "utf8"));
    if (Array.isArray(parsed?.targets)) return parsed.targets;
  } catch {
    // fallback
  }
  return [];
}

export function broadcastFleetVaccine({
  vaccineType = "auto_heal_all",
  products = null,
  apply = false,
  autoCommit = false,
  push = false,
} = {}) {
  const allTargets = loadFleetTargetsList();
  const allowSet = new Set(allTargets.map((t) => t.productId));

  let selectedIds = allTargets.map((t) => t.productId);
  if (Array.isArray(products) && products.length > 0) {
    selectedIds = products.filter((id) => typeof id === "string" && allowSet.has(id));
  }

  const effectiveVaccine = vaccineType === "auto_heal_all" ? null : vaccineType;
  const results = [];

  for (const pid of selectedIds) {
    const prodPath = path.resolve(DEFAULT_BRAIN_ROOT, "..", pid);
    if (!fs.existsSync(prodPath)) {
      results.push({ productId: pid, exists: false, error: "Diretório não encontrado no workspace" });
      continue;
    }

    try {
      const heal = autoHealProject({
        projectPath: prodPath,
        apply: Boolean(apply),
        vaccineType: effectiveVaccine,
      });

      let committed = false;
      let pushed = false;
      if (apply && autoCommit) {
        try {
          const dirty = execFileSync("git", ["status", "--porcelain"], {
            cwd: prodPath,
            encoding: "utf8",
          }).trim();
          if (dirty) {
            execFileSync("git", ["add", "-A"], { cwd: prodPath, stdio: "ignore" });
            execFileSync(
              "git",
              ["commit", "-m", `chore(shapelab): fleet broadcast ${vaccineType} [skip ci]`],
              { cwd: prodPath, stdio: "ignore" }
            );
            committed = true;
            if (push) {
              execFileSync("git", ["push", "origin", "main"], { cwd: prodPath, stdio: "ignore" });
              pushed = true;
            }
          }
        } catch {
          // ignore git error if nothing to commit
        }
      }

      results.push({
        productId: pid,
        exists: true,
        initialScore: heal.initialScore,
        postScore: heal.postScore,
        actionsCount: Array.isArray(heal.actions) ? heal.actions.length : 0,
        committed,
        pushed,
      });
    } catch (err) {
      results.push({ productId: pid, exists: true, error: err.message });
    }
  }

  const healedCount = results.filter((r) => !r.error).length;
  return {
    mode: apply ? "applied" : "dry-run",
    vaccineType,
    targetCount: selectedIds.length,
    healedCount,
    results,
    summary: `Fleet Broadcast (${apply ? "APLICADO" : "DRY-RUN"}) '${vaccineType}': ${healedCount}/${selectedIds.length} produto(s) processado(s).`,
  };
}
