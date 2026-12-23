import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function safeReadJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function safeReadText(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function detectProductVersion(cwd) {
  const pubspecMob = path.join(cwd, "mobile", "pubspec.yaml");
  const pubspecRoot = path.join(cwd, "pubspec.yaml");
  for (const f of [pubspecMob, pubspecRoot]) {
    const raw = safeReadText(f);
    if (raw) {
      const m = raw.match(/^version:\s*([^\s\r\n]+)/m);
      if (m) return ` | Produto v${m[1]}`;
    }
  }
  for (const f of [path.join(cwd, "apps", "web", "package.json"), path.join(cwd, "package.json")]) {
    const pkg = safeReadJson(f);
    if (pkg?.version) return ` | Produto v${pkg.version}`;
  }
  const pyproj = safeReadText(path.join(cwd, "backend", "pyproject.toml"));
  if (pyproj) {
    const m = pyproj.match(/^version\s*=\s*"([^"]+)"/m);
    if (m) return ` | Produto v${m[1]}`;
  }
  const verPy = safeReadText(path.join(cwd, "backend", "version.py"));
  if (verPy) {
    const m = verPy.match(/__version__\s*=\s*['"]([^'"]+)['"]/);
    if (m) return ` | Produto v${m[1]}`;
  }
  return "";
}

function emitSystemMessage(msg) {
  process.stdout.write(JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: msg } }] }));
}

try {
  const raw = readStdin();
  if (!raw.trim()) {
    process.stdout.write("{}");
    process.exit(0);
  }
  const inputObj = JSON.parse(raw);
  const cwd =
    (typeof inputObj.cwd === "string" && inputObj.cwd.trim()) ||
    (Array.isArray(inputObj.workspacePaths) && inputObj.workspacePaths[0]) ||
    "";

  if (!cwd || !fs.existsSync(cwd)) {
    process.stdout.write("{}");
    process.exit(0);
  }

  const pluginJson = safeReadJson(path.join(path.dirname(__dirname), "plugin.json"));
  const pluginVer = pluginJson?.version ? String(pluginJson.version) : "3.10.0";

  const brainRootEnv =
    process.env.SHAPELAB_BRAIN_ROOT ||
    path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

  let pluginUpdateNote = "";
  const centralPluginJson = safeReadJson(path.join(brainRootEnv, "plugins", "shapelab-os", "plugin.json"));
  if (centralPluginJson?.version && String(centralPluginJson.version) !== pluginVer) {
    pluginUpdateNote = ` Plugin shapelab-os central esta em v${centralPluginJson.version} (rode scripts/install_plugin.ps1 -Mode install).`;
  }

  const localBrainVerPath = path.join(cwd, ".shapelab", "VERSION");
  if (fs.existsSync(localBrainVerPath)) {
    const localBrainVer = (safeReadText(localBrainVerPath) || "").trim();
    const centralVer = (safeReadText(path.join(brainRootEnv, "VERSION")) || "").trim();
    const syncNote =
      centralVer && centralVer !== localBrainVer
        ? ` Aviso: central shapelab-brain esta em v${centralVer} (rode scripts/brain_sync.ps1 -Mode pull ou scripts/brain_sync.sh pull).`
        : "";
    const prodVer = detectProductVersion(cwd);

    let pulseNote = "";
    const pulse = safeReadJson(path.join(cwd, ".shapelab", ".shapelab_pulse.json"));
    if (pulse && Number(pulse.alertsCount) > 0) {
      const topMsg = pulse.alerts?.[0]?.message ? ` Ex.: ${pulse.alerts[0].message}` : "";
      pulseNote = ` Pulse: ${pulse.alertsCount} alerta(s) pendente(s) (cobertura ${pulse.coveragePct}%).${topMsg}`;
    }

    emitSystemMessage(
      `[ShapeLab OS v${pluginVer}] Brain ativo (.shapelab v${localBrainVer}${prodVer}).${syncNote}${pluginUpdateNote}${pulseNote} Consulte .shapelab/INDEX.md sob demanda. Auto-aprendizado por versao/commit habilitado.`
    );
    process.exit(0);
  }

  if (path.basename(cwd) === "shapelab-brain" && fs.existsSync(path.join(cwd, "INDEX.md"))) {
    const bVer = (safeReadText(path.join(cwd, "VERSION")) || "dev").trim();
    emitSystemMessage(
      `[ShapeLab OS v${pluginVer}] Workspace Central shapelab-brain (v${bVer}).${pluginUpdateNote} Padroes universais, FinOps e Squad ativos.`
    );
    process.exit(0);
  }

  process.stdout.write("{}");
} catch {
  process.stdout.write("{}");
}
