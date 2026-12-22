import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRAIN_ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.SHAPELAB_COCKPIT_PORT) || 3333;

const PLUGIN_MCP_DIR =
  process.env.SHAPELAB_PLUGIN_MCP_DIR ||
  path.join(os.homedir(), '.gemini', 'config', 'plugins', 'shapelab-os', 'mcp');

let autoHealProject = null;
let checkFleetTelemetry = null;
let semanticSearch = null;
let auditPreflight = null;
let scaffoldSaas = null;
let analyzeProjectSpec = null;
let checkFinopsQuota = null;
let broadcastFleetVaccine = null;
let provisionEdgeTarget = null;
let scanCuratorRadar = null;
let reconcileFleetMatrix = null;
let runModernizationAdvisor = null;

async function initModules() {
  try {
    const autoHealMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'auto_heal.mjs')).href);
    autoHealProject = autoHealMod.autoHealProject;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading auto_heal:', e.message);
  }

  try {
    const fleetMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'fleet_telemetry.mjs')).href);
    checkFleetTelemetry = fleetMod.checkFleetTelemetry;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading fleet_telemetry:', e.message);
  }

  try {
    const searchMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'semantic_search.mjs')).href);
    semanticSearch = searchMod.semanticSearch;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading semantic_search:', e.message);
  }

  try {
    const scaffoldMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'scaffold_saas.mjs')).href);
    scaffoldSaas = scaffoldMod.scaffoldSaas;
    analyzeProjectSpec = scaffoldMod.analyzeProjectSpec;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading scaffold_saas:', e.message);
  }

  try {
    const finopsMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'finops_quota.mjs')).href);
    checkFinopsQuota = finopsMod.checkFinopsQuota;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading finops_quota:', e.message);
  }

  try {
    const bcMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'fleet_broadcast.mjs')).href);
    broadcastFleetVaccine = bcMod.broadcastFleetVaccine;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading fleet_broadcast:', e.message);
  }

  try {
    const edgeMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'edge_provisioner.mjs')).href);
    provisionEdgeTarget = edgeMod.provisionEdgeTarget;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading edge_provisioner:', e.message);
  }

  try {
    const radMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'curator_radar.mjs')).href);
    scanCuratorRadar = radMod.scanCuratorRadar;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading curator_radar:', e.message);
  }

  try {
    const matMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'matrix_reconcile.mjs')).href);
    reconcileFleetMatrix = matMod.reconcileFleetMatrix;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading matrix_reconcile:', e.message);
  }

  try {
    const advMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'tools', 'modernization_advisor.mjs')).href);
    runModernizationAdvisor = advMod.runModernizationAdvisor;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading modernization_advisor:', e.message);
  }

  try {
    const auditMod = await import(pathToFileURL(path.join(PLUGIN_MCP_DIR, 'ci_preflight_check.mjs')).href);
    auditPreflight = auditMod.auditPreflight;
  } catch (e) {
    console.warn('[CockpitServer] Warning loading auditPreflight:', e.message);
  }
}

function getGitHead(dir) {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf-8' }).trim().slice(0, 7);
  } catch {
    return 'unknown';
  }
}

function getBrainVersion() {
  try {
    return fs.readFileSync(path.join(BRAIN_ROOT, 'VERSION'), 'utf-8').trim();
  } catch {
    return '2.19.1';
  }
}

function loadFleetTargets() {
  try {
    const targetsPath = path.join(BRAIN_ROOT, 'memory', 'fleet_targets.json');
    const parsed = JSON.parse(fs.readFileSync(targetsPath, 'utf-8'));
    if (Array.isArray(parsed?.targets) && parsed.targets.length > 0) {
      return parsed.targets;
    }
  } catch {}
  return [
    { productId: 'B2B-personal-ia', name: 'Mr. Coach (PWA & Web)' },
    { productId: 'ReformAI', name: 'ReformAI (Marketplace)' },
    { productId: 'Smart-EV-Hub', name: 'Smart EV Hub (IoT Gateway)' },
    { productId: 'mecanic-saas', name: 'Mecanic Lab (SaaS Automotivo)' }
  ];
}

function isAllowedProductId(pid) {
  if (!pid || typeof pid !== 'string') return false;
  return loadFleetTargets().some((t) => t.productId === pid);
}

function countTotalSkills() {
  let count = 0;
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.md')) count += 1;
    }
  };
  walk(path.join(BRAIN_ROOT, 'skills'));
  return count || 12;
}

function getGitDirtyCount(dir) {
  try {
    const out = execFileSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf-8' }).trim();
    if (!out) return 0;
    return out.split(/\r?\n/).filter(Boolean).length;
  } catch {
    return 0;
  }
}

function checkCiBudgetShield(prodPath) {
  try {
    const wfDir = path.join(prodPath, '.github', 'workflows');
    if (!fs.existsSync(wfDir)) return { ciBudgetSafe: true, ciNote: 'Sem workflows' };
    const brainSyncPath = path.join(wfDir, 'brain_sync.yml');
    if (fs.existsSync(brainSyncPath)) {
      const yml = fs.readFileSync(brainSyncPath, 'utf-8');
      if (/^\s*schedule\s*:/m.test(yml) || /^\s*-\s*cron\s*:/m.test(yml)) {
        return { ciBudgetSafe: false, ciNote: 'Cron ativo (cota)' };
      }
    }
    const preflightPath = path.join(wfDir, 'ci_preflight.yml');
    if (fs.existsSync(preflightPath)) {
      const pre = fs.readFileSync(preflightPath, 'utf-8');
      const hasSubmodIgnore = pre.includes("'.shapelab'") || pre.includes('".shapelab"');
      if (!hasSubmodIgnore && /^\s*push\s*:/m.test(pre)) {
        return { ciBudgetSafe: false, ciNote: 'Falta ignore .shapelab' };
      }
    }
    return { ciBudgetSafe: true, ciNote: 'CI Shield OK' };
  } catch {
    return { ciBudgetSafe: true, ciNote: 'CI Shield OK' };
  }
}

function getVaccines() {
  try {
    const matrixPath = path.join(BRAIN_ROOT, 'memory', 'PRODUCT_MATRIX.md');
    if (!fs.existsSync(matrixPath)) return [];
    const content = fs.readFileSync(matrixPath, 'utf-8');
    const lines = content.split(/\r?\n/);
    const headerLine = lines.find((l) => l.startsWith('| Skill Oficial'));
    const headers = headerLine
      ? headerLine.split('|').map((c) => c.trim()).filter(Boolean).slice(1)
      : ['B2B-personal-ia', 'ReformAI', 'Smart-EV-Hub', 'mecanic-saas', 'tattoo-saas'];
    const colKeys = headers.map((h) => h.split(' ')[0].replace(/`/g, '').trim());
    const rows = lines.filter((l) => l.startsWith('| `skills/'));
    return rows.map((row) => {
      const cols = row.split('|').map((c) => c.trim()).filter(Boolean);
      const obj = { skill: cols[0]?.replace(/`/g, '') || '' };
      colKeys.forEach((key, idx) => {
        obj[key] = cols[idx + 1] || '';
      });
      return obj;
    });
  } catch {
    return [];
  }
}

function getProductInfo(id, displayNameOverride) {
  const prodPath = path.resolve(BRAIN_ROOT, '..', id);
  const exists = fs.existsSync(prodPath);
  if (!exists) {
    return {
      id,
      displayName: displayNameOverride || id,
      path: prodPath,
      exists: false,
      status: 'MISSING',
      appVersion: '0.0.0',
      shapelabVersion: '0.0.0',
      submoduleHead: 'unknown',
      inSyncWithCentralHead: false,
      gitDirtyCount: 0,
      ciBudgetSafe: true,
      ciNote: 'Ausente',
      auditScore: 0,
      checks: []
    };
  }

  const submodVersionPath = path.join(prodPath, '.shapelab', 'VERSION');
  const shapelabVersion = fs.existsSync(submodVersionPath)
    ? fs.readFileSync(submodVersionPath, 'utf-8').trim()
    : 'unknown';

  let submoduleHead = 'unknown';
  try {
    submoduleHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: path.join(prodPath, '.shapelab'), encoding: 'utf-8' }).trim().slice(0, 7);
  } catch {}

  const centralHead = getGitHead(BRAIN_ROOT);

  let appVersion = '1.0.0';
  const pubspecPath = path.join(prodPath, 'pubspec.yaml');
  const mobilePubspecPath = path.join(prodPath, 'mobile', 'pubspec.yaml');
  const packageJsonPath = path.join(prodPath, 'package.json');
  const versionPyPath = path.join(prodPath, 'backend', 'version.py');

  const resolvedPubspec = fs.existsSync(mobilePubspecPath) ? mobilePubspecPath : fs.existsSync(pubspecPath) ? pubspecPath : null;
  if (resolvedPubspec) {
    const pub = fs.readFileSync(resolvedPubspec, 'utf-8');
    const m = pub.match(/version:\s*([^\s+]+)/);
    if (m) appVersion = m[1];
  } else if (fs.existsSync(versionPyPath)) {
    const py = fs.readFileSync(versionPyPath, 'utf-8');
    const m = py.match(/__version__\s*=\s*['"]([^'"]+)['"]/);
    if (m) appVersion = m[1];
  } else if (fs.existsSync(packageJsonPath)) {
    try {
      appVersion = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8')).version || appVersion;
    } catch {}
  }

  let auditScore = 100;
  let checks = [];
  if (auditPreflight) {
    try {
      const report = auditPreflight({ projectPath: prodPath });
      auditScore = report.score ?? 100;
      checks = report.checks || [];
    } catch {}
  }

  const gitDirtyCount = getGitDirtyCount(prodPath);
  const { ciBudgetSafe, ciNote } = checkCiBudgetShield(prodPath);

  return {
    id,
    displayName: displayNameOverride || id,
    path: prodPath,
    exists: true,
    status: submoduleHead === centralHead ? 'OK' : 'PENDING_SYNC',
    appVersion,
    shapelabVersion,
    submoduleHead,
    inSyncWithCentralHead: submoduleHead === centralHead,
    gitDirtyCount,
    ciBudgetSafe,
    ciNote,
    auditScore,
    checks
  };
}

function getFullCockpitData() {
  const centralHead = getGitHead(BRAIN_ROOT);
  const centralVersion = getBrainVersion();
  const targets = loadFleetTargets();
  const products = targets.map((t) => getProductInfo(t.productId, t.name));
  const totalSkills = countTotalSkills();
  const vaccines = getVaccines();

  return {
    brain: {
      root: BRAIN_ROOT,
      version: centralVersion,
      head: centralHead,
      totalSkills
    },
    centralVersion,
    centralHead,
    totalSkills,
    products,
    vaccines,
    hostMode: `LIVE SERVER (localhost:${PORT})`,
    generatedAt: new Date().toISOString()
  };
}

const server = http.createServer(async (req, res) => {
  const reqOrigin = req.headers.origin;
  const isAllowedOrigin = (origin) => {
    if (!origin) return true;
    if (origin === `http://localhost:${PORT}` || origin === `http://127.0.0.1:${PORT}`) return true;
    if (origin === 'null' || origin.startsWith('vscode-webview://')) return true;
    return false;
  };
  if (reqOrigin && isAllowedOrigin(reqOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    if (reqOrigin && !isAllowedOrigin(reqOrigin)) {
      res.writeHead(403);
      res.end();
      return;
    }
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost:' + PORT}`);

  const sendJson = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data, null, 2));
  };

  if (reqOrigin && !isAllowedOrigin(reqOrigin)) {
    sendJson({ success: false, message: 'Forbidden origin' }, 403);
    return;
  }

  const readBody = () => new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        resolve({});
      }
    });
  });

  try {
    if (url.pathname === '/' || url.pathname === '/cockpit') {
      const templatePath = path.join(__dirname, 'cockpit_app.html');
      if (!fs.existsSync(templatePath)) {
        res.writeHead(404);
        res.end('cockpit_app.html not found');
        return;
      }
      let html = fs.readFileSync(templatePath, 'utf-8');
      const liveData = getFullCockpitData();
      const injection = `<script id="shapelab-live-data">window.__SHAPELAB_COCKPIT_DATA__ = ${JSON.stringify(liveData)};</script>`;
      html = html.replace('</head>', `${injection}\n</head>`);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (url.pathname === '/api/status') {
      sendJson({
        online: true,
        version: getBrainVersion(),
        centralHead: getGitHead(BRAIN_ROOT),
        timestamp: new Date().toISOString()
      });
      return;
    }

    if (url.pathname === '/api/data') {
      sendJson(getFullCockpitData());
      return;
    }

    if (url.pathname === '/api/sync' && req.method === 'POST') {
      const body = await readBody();
      const targetProd = body.product || 'ALL';
      const allIds = loadFleetTargets().map((t) => t.productId);
      if (targetProd !== 'ALL' && !isAllowedProductId(targetProd)) {
        sendJson({ success: false, message: `Invalid productId: ${targetProd}` }, 400);
        return;
      }
      const results = [];
      const prodsToSync = targetProd === 'ALL' ? allIds : [targetProd];

      const centralHead = getGitHead(BRAIN_ROOT);
      const centralSyncScript = path.join(BRAIN_ROOT, 'scripts', 'brain_sync.ps1');
      for (const pid of prodsToSync) {
        const prodDir = path.resolve(BRAIN_ROOT, '..', pid);
        const submodDir = path.join(prodDir, '.shapelab');
        if (fs.existsSync(submodDir)) {
          try {
            execFileSync('git', ['fetch', 'origin', 'main'], { cwd: submodDir, encoding: 'utf-8' });
            execFileSync('git', ['checkout', centralHead], { cwd: submodDir, encoding: 'utf-8' });
            if (fs.existsSync(centralSyncScript)) {
              const destSyncDir = path.join(prodDir, 'scripts');
              fs.mkdirSync(destSyncDir, { recursive: true });
              fs.copyFileSync(centralSyncScript, path.join(destSyncDir, 'brain_sync.ps1'));
            }
            execFileSync('git', ['add', '.shapelab', 'scripts/brain_sync.ps1'], { cwd: prodDir, encoding: 'utf-8' });
            try {
              execFileSync('git', ['commit', '-m', `chore(shapelab): sync submodule to ${centralHead} [skip ci]`], { cwd: prodDir, encoding: 'utf-8' });
            } catch {}
            results.push({ product: pid, status: 'SYNCED', head: centralHead });
          } catch (e) {
            results.push({ product: pid, status: 'ERROR', error: e.message });
          }
        }
      }
      sendJson({ success: true, results, liveData: getFullCockpitData() });
      return;
    }

    if (url.pathname === '/api/auto-heal' && req.method === 'POST') {
      const body = await readBody();
      const pid = body.projectId || loadFleetTargets()[0]?.productId || 'B2B-personal-ia';
      if (!isAllowedProductId(pid)) {
        sendJson({ success: false, message: `Invalid projectId: ${pid}` }, 400);
        return;
      }
      const prodDir = path.resolve(BRAIN_ROOT, '..', pid);
      if (autoHealProject) {
        const healResult = autoHealProject({
          projectPath: prodDir,
          apply: body.apply !== false,
          rules: Array.isArray(body.rules) ? body.rules : null,
          vaccineType: body.vaccineType || null
        });
        sendJson({ success: !healResult?.error, healResult, liveData: getFullCockpitData() });
      } else {
        sendJson({ success: false, message: 'autoHealProject module not loaded' }, 500);
      }
      return;
    }

    if (url.pathname === '/api/doctor' && (req.method === 'GET' || req.method === 'POST')) {
      const doctorPath = path.join(BRAIN_ROOT, 'scripts', 'brain_doctor.ps1');
      if (!fs.existsSync(doctorPath)) {
        sendJson({ success: false, message: 'brain_doctor.ps1 not found' }, 404);
        return;
      }
      try {
        const out = execFileSync(
          'powershell',
          ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', doctorPath],
          { cwd: BRAIN_ROOT, encoding: 'utf-8', timeout: 30000 }
        );
        sendJson({ success: true, exitCode: 0, output: out.trim() });
      } catch (e) {
        sendJson({
          success: false,
          exitCode: e.status ?? 1,
          output: (e.stdout || e.stderr || e.message || '').toString().trim()
        });
      }
      return;
    }

    if (url.pathname === '/api/scaffold/analyze' && req.method === 'POST') {
      const body = await readBody();
      if (analyzeProjectSpec) {
        const analysis = analyzeProjectSpec({
          specContent: body.specContent || '',
          fileName: body.fileName || ''
        });
        sendJson({ success: !analysis?.error, analysis });
      } else {
        sendJson({ success: false, message: 'analyzeProjectSpec module not loaded' }, 500);
      }
      return;
    }

    if (url.pathname === '/api/scaffold' && req.method === 'POST') {
      const body = await readBody();
      if (scaffoldSaas) {
        const isDryRun = body.dryRun !== false;
        const result = scaffoldSaas({
          productName: body.productName,
          displayName: body.displayName,
          domain: body.domain,
          description: body.description,
          stack: body.stack || 'flutter-fastapi',
          modules: Array.isArray(body.modules) ? body.modules : [],
          createGithubRepo: body.createGithubRepo !== false,
          githubVisibility: body.githubVisibility || 'private',
          githubOwner: body.githubOwner,
          registerInFleet: body.registerInFleet !== false,
          specContent: body.specContent || '',
          dryRun: isDryRun
        });
        sendJson({
          success: !result?.error,
          result,
          liveData: !isDryRun && !result?.error ? getFullCockpitData() : undefined
        });
      } else {
        sendJson({ success: false, message: 'scaffoldSaas module not loaded' }, 500);
      }
      return;
    }

    if (url.pathname === '/api/telemetry' && (req.method === 'GET' || req.method === 'POST')) {
      if (checkFleetTelemetry) {
        const report = await checkFleetTelemetry({});
        sendJson({
          success: true,
          report: {
            ...report,
            normalizedTargets: report.targets
          }
        });
      } else {
        sendJson({ success: false, message: 'checkFleetTelemetry module not loaded' }, 500);
      }
      return;
    }

    if (url.pathname === '/api/semantic-search' && req.method === 'POST') {
      const body = await readBody();
      const query = body.query || 'anti takeover';
      if (semanticSearch) {
        const results = semanticSearch({ query, topK: 5, minScore: 0.1 });
        sendJson({ success: true, query, results });
      } else {
        sendJson({ success: false, message: 'semanticSearch module not loaded' }, 500);
      }
      return;
    }

    if (url.pathname === '/api/audit' && req.method === 'POST') {
      const body = await readBody();
      const pid = body.projectId || 'ALL';
      if (!auditPreflight) {
        sendJson({ success: false, message: 'auditPreflight module not loaded' }, 500);
        return;
      }
      if (pid !== 'ALL' && !isAllowedProductId(pid)) {
        sendJson({ success: false, message: `Invalid projectId: ${pid}` }, 400);
        return;
      }
      if (pid === 'ALL') {
        const allIds = loadFleetTargets().map((t) => t.productId);
        const reports = allIds.map((id) => ({
          projectId: id,
          report: auditPreflight({ projectPath: path.resolve(BRAIN_ROOT, '..', id) })
        }));
        sendJson({ success: true, projectId: 'ALL', reports, liveData: getFullCockpitData() });
      } else {
        const prodDir = path.resolve(BRAIN_ROOT, '..', pid);
        const report = auditPreflight({ projectPath: prodDir });
        sendJson({ success: true, projectId: pid, report, liveData: getFullCockpitData() });
      }
      return;
    }

    if (url.pathname === '/api/finops' && (req.method === 'GET' || req.method === 'POST')) {
      const body = req.method === 'POST' ? await readBody() : {};
      if (!checkFinopsQuota) {
        sendJson({ success: false, message: 'checkFinopsQuota module not loaded' }, 500);
        return;
      }
      const report = await checkFinopsQuota({
        owner: body.owner,
        monthlyBudgetMinutes: body.monthlyBudgetMinutes || 2000,
        runsPerRepo: body.runsPerRepo || 20
      });
      sendJson({ success: true, report });
      return;
    }

    if (url.pathname === '/api/fleet-broadcast' && req.method === 'POST') {
      const body = await readBody();
      if (!broadcastFleetVaccine) {
        sendJson({ success: false, message: 'broadcastFleetVaccine module not loaded' }, 500);
        return;
      }
      const allowedSet = new Set(loadFleetTargets().map((t) => t.productId));
      const products = Array.isArray(body.products)
        ? body.products.filter((p) => allowedSet.has(p))
        : null;
      const result = broadcastFleetVaccine({
        vaccineType: body.vaccineType || 'auto_heal_all',
        products,
        apply: body.apply === true,
        autoCommit: body.autoCommit === true,
        push: body.push === true
      });
      sendJson({
        success: true,
        result,
        liveData: body.apply === true ? getFullCockpitData() : undefined
      });
      return;
    }

    if (url.pathname === '/api/edge-provision' && req.method === 'POST') {
      const body = await readBody();
      if (!provisionEdgeTarget) {
        sendJson({ success: false, message: 'provisionEdgeTarget module not loaded' }, 500);
        return;
      }
      const pid = body.productId || loadFleetTargets()[0]?.productId;
      if (!isAllowedProductId(pid)) {
        sendJson({ success: false, message: `Invalid productId: ${pid}` }, 400);
        return;
      }
      const result = await provisionEdgeTarget({
        productId: pid,
        domain: body.domain,
        d1DatabaseName: body.d1DatabaseName,
        owner: body.owner,
        apply: body.apply === true
      });
      sendJson({ success: !result?.error, result });
      return;
    }

    if (url.pathname === '/api/curator-radar' && (req.method === 'GET' || req.method === 'POST')) {
      const body = req.method === 'POST' ? await readBody() : {};
      if (!scanCuratorRadar) {
        sendJson({ success: false, message: 'scanCuratorRadar module not loaded' }, 500);
        return;
      }
      const result = scanCuratorRadar({
        limitPerRepo: body.limitPerRepo || 8,
        minScore: body.minScore || 7
      });
      sendJson({ success: true, result });
      return;
    }

    if (url.pathname === '/api/matrix-reconcile' && (req.method === 'GET' || req.method === 'POST')) {
      const body = req.method === 'POST' ? await readBody() : {};
      if (!reconcileFleetMatrix) {
        sendJson({ success: false, message: 'reconcileFleetMatrix module not loaded' }, 500);
        return;
      }
      const result = reconcileFleetMatrix({ writePulse: body.writePulse === true });
      sendJson({ success: true, result });
      return;
    }

    if (url.pathname === '/api/modernization-advisor' && (req.method === 'GET' || req.method === 'POST')) {
      const body = req.method === 'POST' ? await readBody() : {};
      if (!runModernizationAdvisor) {
        sendJson({ success: false, message: 'runModernizationAdvisor module not loaded' }, 500);
        return;
      }
      const result = runModernizationAdvisor({
        productId: body.productId || null,
        staleDaysThreshold: body.staleDaysThreshold || 180
      });
      sendJson({ success: true, result });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  } catch (err) {
    sendJson({ success: false, error: err.message }, 500);
  }
});

await initModules();

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n======================================================`);
  console.log(`🚀 ShapeLab Founder Cockpit Live API Server`);
  console.log(`URL Local: http://localhost:${PORT}/`);
  console.log(`Endpoints: /api/status, /api/data, /api/sync, /api/auto-heal, /api/doctor, /api/scaffold, /api/telemetry, /api/semantic-search, /api/audit, /api/finops, /api/fleet-broadcast, /api/edge-provision, /api/curator-radar, /api/matrix-reconcile, /api/modernization-advisor`);
  console.log(`Brain Root: ${BRAIN_ROOT} (${getBrainVersion()} @ ${getGitHead(BRAIN_ROOT)})`);
  console.log(`======================================================\n`);
});
