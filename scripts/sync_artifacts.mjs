#!/usr/bin/env node
/**
 * ShapeLab SSOT Artifact Syncer (Zero-Deps ESM)
 * Keeps generated copies in plugins/shapelab-os/mcp/ and infra/cockpit-edge/public/
 * strictly synchronized with the single source of truth under scripts/.
 *
 * Usage:
 *   node scripts/sync_artifacts.mjs          # sync files
 *   node scripts/sync_artifacts.mjs --check  # fail (exit 1) if any drift exists
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAIN_ROOT = path.resolve(__dirname, "..");
const CHECK_ONLY = process.argv.includes("--check");

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function collectMappings(root) {
  const mappings = [
    {
      src: path.join(root, "scripts", "shapelab_brain_mcp.mjs"),
      dst: path.join(root, "plugins", "shapelab-os", "mcp", "shapelab_brain_mcp.mjs"),
    },
    {
      src: path.join(root, "scripts", "ci_preflight_check.mjs"),
      dst: path.join(root, "plugins", "shapelab-os", "mcp", "ci_preflight_check.mjs"),
    },
    {
      src: path.join(root, "scripts", "cockpit_app.html"),
      dst: path.join(root, "plugins", "shapelab-os", "mcp", "cockpit_app.html"),
    },
    {
      src: path.join(root, "scripts", "cockpit_app.html"),
      dst: path.join(root, "infra", "cockpit-edge", "public", "index.html"),
    },
  ];

  const toolsDir = path.join(root, "scripts", "tools");
  const pluginToolsDir = path.join(root, "plugins", "shapelab-os", "mcp", "tools");
  for (const entry of fs.readdirSync(toolsDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".mjs")) continue;
    mappings.push({
      src: path.join(toolsDir, entry.name),
      dst: path.join(pluginToolsDir, entry.name),
    });
  }

  return mappings;
}

export function syncArtifacts({ root = BRAIN_ROOT, checkOnly = false } = {}) {
  const mappings = collectMappings(root);
  const drifted = [];
  const synced = [];

  for (const { src, dst } of mappings) {
    const relSrc = path.relative(root, src).replace(/\\/g, "/");
    const relDst = path.relative(root, dst).replace(/\\/g, "/");
    if (!fs.existsSync(src)) {
      drifted.push({ relSrc, relDst, reason: "source_missing" });
      continue;
    }
    const inSync = fs.existsSync(dst) && sha256(src) === sha256(dst);
    if (!inSync) {
      if (checkOnly) {
        drifted.push({ relSrc, relDst, reason: fs.existsSync(dst) ? "content_mismatch" : "target_missing" });
      } else {
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(src, dst);
        synced.push({ relSrc, relDst });
      }
    }
  }

  // Detect orphan files inside plugins/shapelab-os/mcp/tools/
  const srcToolNames = new Set(
    fs.readdirSync(path.join(root, "scripts", "tools")).filter((n) => n.endsWith(".mjs"))
  );
  const pluginToolsDir = path.join(root, "plugins", "shapelab-os", "mcp", "tools");
  if (fs.existsSync(pluginToolsDir)) {
    for (const name of fs.readdirSync(pluginToolsDir)) {
      if (name.endsWith(".mjs") && !srcToolNames.has(name)) {
        const relDst = `plugins/shapelab-os/mcp/tools/${name}`;
        drifted.push({ relSrc: "(none)", relDst, reason: "orphan_target" });
      }
    }
  }

  return { checked: mappings.length, drifted, synced };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const result = syncArtifacts({ root: BRAIN_ROOT, checkOnly: CHECK_ONLY });
  if (CHECK_ONLY) {
    if (result.drifted.length > 0) {
      console.error(`[SSOT DRIFT] ${result.drifted.length} artifact(s) out of sync:`);
      for (const d of result.drifted) {
        console.error(`  - ${d.relDst} (${d.reason}; expected from ${d.relSrc})`);
      }
      console.error("Run: node scripts/sync_artifacts.mjs");
      process.exit(1);
    }
    console.log(`[SSOT OK] All ${result.checked} mirrored artifacts are strictly in sync.`);
  } else {
    if (result.drifted.some((d) => d.reason === "orphan_target" || d.reason === "source_missing")) {
      console.error("[SSOT WARNING] Unresolved drift:", result.drifted);
      process.exit(1);
    }
    console.log(`[SSOT SYNC] Checked ${result.checked} artifacts, updated ${result.synced.length}.`);
    for (const s of result.synced) {
      console.log(`  - ${s.relSrc} -> ${s.relDst}`);
    }
  }
}
