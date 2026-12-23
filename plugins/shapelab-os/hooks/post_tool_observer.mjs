import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

try {
  const raw = readStdin();
  if (!raw.trim()) {
    process.stdout.write("{}");
    process.exit(0);
  }
  const inputObj = JSON.parse(raw);
  if (inputObj?.error) {
    process.stdout.write("{}");
    process.exit(0);
  }

  const convId = String(inputObj?.conversationId || "default");
  const convSafe = convId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const cwd = String(inputObj?.cwd || "");
  const toolName = String(inputObj?.toolCall?.name || "");
  const argsJson = inputObj?.toolCall?.args ? JSON.stringify(inputObj.toolCall.args) : "";

  if (/shapelab-brain|\.shapelab/i.test(cwd) || /\.shapelab|shapelab-brain/i.test(argsJson)) {
    process.stdout.write("{}");
    process.exit(0);
  }

  let trigger = "";
  if (toolName === "run_command") {
    if (/git\s+commit|update_version\.dart|scripts[/\\]version\.(py|mjs)/i.test(argsJson) && !/brain_sync\.(ps1|sh)/i.test(argsJson)) {
      trigger = `command:${toolName}`;
    }
  } else if (toolName === "write_file" || toolName === "edit_file") {
    if (/pubspec\.yaml|package\.json|pyproject\.toml|app_changelog\.dart|version\.json|app_config\.dart|wrangler\.jsonc|migrations[/\\].+\.sql/i.test(argsJson)) {
      trigger = `file:${toolName}`;
    }
  }

  if (trigger) {
    let deltaPath = "";
    if (cwd) {
      for (const cand of [path.join("mobile", "build", "release_delta.json"), path.join("build", "release_delta.json")]) {
        const fullCand = path.join(cwd, cand);
        if (fs.existsSync(fullCand)) {
          deltaPath = fullCand;
          break;
        }
      }
    }
    const stateDir = process.env.PLUGIN_DATA || path.join(os.tmpdir(), "shapelab-os-hooks");
    fs.mkdirSync(stateDir, { recursive: true });
    const markerPath = path.join(stateDir, `pending_${convSafe}.json`);
    fs.writeFileSync(
      markerPath,
      JSON.stringify({ trigger, cwd, deltaPath, timestamp: new Date().toISOString() }),
      "utf8"
    );
  }

  process.stdout.write("{}");
} catch {
  process.stdout.write("{}");
}
