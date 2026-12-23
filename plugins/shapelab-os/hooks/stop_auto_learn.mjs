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

function allow() {
  process.stdout.write('{"decision":"allow"}');
  process.exit(0);
}

try {
  const raw = readStdin();
  if (!raw.trim()) allow();
  const inputObj = JSON.parse(raw);

  const continuationActive = Boolean(inputObj?.continuationActive);
  const terminationReason = String(inputObj?.terminationReason || "");
  const fullyIdle = inputObj?.fullyIdle === undefined ? true : Boolean(inputObj.fullyIdle);

  // Strict anti-infinite-loop guard
  if (continuationActive || terminationReason !== "NO_TOOL_CALL" || !fullyIdle) {
    allow();
  }

  const convId = String(inputObj?.conversationId || "default");
  const convSafe = convId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const stateDir = process.env.PLUGIN_DATA || path.join(os.tmpdir(), "shapelab-os-hooks");
  const markerPath = path.join(stateDir, `pending_${convSafe}.json`);

  if (fs.existsSync(markerPath)) {
    try {
      fs.unlinkSync(markerPath);
    } catch {}
    const reason =
      "[ShapeLab OS Auto-Learn] Foi detectada uma atualizacao de versao ou commit nesta tarefa. Acione brevemente a skill brain-self-learning (ou shapelab-brain-curator em flash): avalie se esta entrega gerou licao reutilizavel (>=2 produtos), melhoria de skill ou atualizacao em PRODUCT_MATRIX.md para o .shapelab. Caso seja especifico do dominio local, apenas declare em 1 linha que foi avaliado e conclua.";
    process.stdout.write(JSON.stringify({ decision: "continue", reason }));
    process.exit(0);
  }

  allow();
} catch {
  allow();
}
