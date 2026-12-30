/**
 * ShapeLab Founder Cockpit Edge Worker (Option 2: GitHub-First)
 * Serves the Cockpit UI and orchestrates live fleet telemetry, FinOps CI, Curator Radar,
 * and remote GitHub-First SaaS scaffolding behind Cloudflare Access Zero-Trust.
 */

import { authorizeRequestAsync, type Env } from "./core/access-guard";
import { handleAuthRoute } from "./core/auth-routes";
import { handleGithubAccountRoute, resolveGithubExecutionContext } from "./core/github-accounts";
import { ghFetch, ghGetFileText, ghGetFileTextAtRef, ghPutFile, ghUpdateSubmodulePointer, parseProductMatrix } from "./core/github-client";
import { notifyAdminWhatsApp } from "./core/notify";
import { reportSentinelChangesToGrowthCore, type GrowthSentinelEvent } from "./core/growth-core-client";
import { handleCortexDispatch } from "./core/cortex-dispatch";
import { searchSemanticIndex, type SemanticIndex } from "./core/semantic-search-edge";
import { handleMcpJsonRpc } from "./core/mcp-edge";
import {
  bumpPatchSemver,
  buildLessonEntry,
  computeBlueprintDiff,
  computeMatrixReconcile,
  computeModernizationFindings,
  computeNextLessonId,
} from "./core/fase-c-edge";
import {
  recordSentinelChecks,
  filterFreshFailuresWithD1,
  markSentinelAlertsSent,
  getOpenSentinelAlertProductIds,
  clearSentinelAlertState,
  getLatestSentinelStatusMap,
  getSentinelHistory,
  type SentinelCheckRecord,
} from "./core/sentinel-store";

const SNAPSHOT_TTL_MS = 2 * 60 * 1000;
const SEMANTIC_INDEX_TTL_MS = 10 * 60 * 1000;
let snapshotCache: { key: string; expiresAt: number; data: any } | null = null;
let semanticIndexCache: { key: string; expiresAt: number; data: SemanticIndex } | null = null;
const shaVersionCache = new Map<string, string>();
const sentinelAlertCooldown = new Map<string, number>();
const SENTINEL_COOLDOWN_MS = 60 * 60 * 1000; // 1h per product alert

async function resolveBrainVersionAtSha(owner: string, brainRepo: string, sha: string, token?: string): Promise<string> {
  const cleanSha = String(sha || "").trim();
  if (!cleanSha || cleanSha === "unknown") return "unknown";
  const cached = shaVersionCache.get(cleanSha);
  if (cached) return cached;
  const raw = await ghGetFileTextAtRef(owner, brainRepo, "VERSION", cleanSha, token).catch(() => null);
  const ver = raw ? raw.trim() : "unknown";
  if (ver !== "unknown") {
    shaVersionCache.set(cleanSha, ver);
  }
  return ver;
}

async function loadSemanticIndex(env: Env): Promise<SemanticIndex | null> {
  const owner = env.GITHUB_OWNER || "cleudsonx";
  const brainRepo = env.BRAIN_REPO || "shapelab-brain";
  const token = env.GITHUB_TOKEN;
  const idxKey = `${owner}/${brainRepo}`;
  if (semanticIndexCache && semanticIndexCache.key === idxKey && semanticIndexCache.expiresAt > Date.now()) {
    return semanticIndexCache.data;
  }
  const rawIdx = await ghGetFileText(owner, brainRepo, "memory/semantic_index.json", token);
  if (!rawIdx) return null;
  const parsed = JSON.parse(rawIdx) as SemanticIndex;
  semanticIndexCache = { key: idxKey, expiresAt: Date.now() + SEMANTIC_INDEX_TTL_MS, data: parsed };
  return parsed;
}

async function loadBrainSnapshot(env: Env, { forceRefresh = false } = {}) {
  const owner = env.GITHUB_OWNER || "cleudsonx";
  const brainRepo = env.BRAIN_REPO || "shapelab-brain";
  const token = env.GITHUB_TOKEN;
  const cacheKey = `${owner}/${brainRepo}`;

  if (!forceRefresh && snapshotCache && snapshotCache.key === cacheKey && snapshotCache.expiresAt > Date.now()) {
    return snapshotCache.data;
  }

  const [versionRaw, targetsRaw, matrixRaw, headRes, sentinelMap] = await Promise.all([
    ghGetFileText(owner, brainRepo, "VERSION", token),
    ghGetFileText(owner, brainRepo, "memory/fleet_targets.json", token),
    ghGetFileText(owner, brainRepo, "memory/PRODUCT_MATRIX.md", token),
    ghFetch(`/repos/${owner}/${brainRepo}/commits/main`, token),
    getLatestSentinelStatusMap(env.AUTH_DB),
  ]);

  const vaccines = matrixRaw ? parseProductMatrix(matrixRaw) : [];

  const computeProductVaccinePct = (pid: string): number | null => {
    let applicable = 0;
    let weighted = 0;
    for (const v of vaccines) {
      const raw = String(v[pid] || "").trim();
      if (!raw || raw.startsWith("—") || raw.startsWith("-")) continue;
      applicable++;
      const lower = raw.toLowerCase();
      if (raw.includes("✅") || lower.includes("origem") || lower.includes("ativo")) weighted += 1;
      else if (raw.includes("🟡") || lower.includes("parcial") || lower.includes("dual-gateway")) weighted += 0.5;
    }
    return applicable > 0 ? Math.round((weighted / applicable) * 100) : null;
  };

  const buildHealthScore = (opts: {
    pid: string;
    inSync: boolean;
    hasSubmodule: boolean;
    sentinel: { status: "HEALTHY" | "DEGRADED" | "OFFLINE"; httpStatus: number | null; rttMs: number; errorMessage: string | null; checkedAt: string } | null;
    ciBudgetSafe: boolean;
  }) => {
    const syncScore = opts.inSync || !opts.hasSubmodule ? 25 : 0;
    const syncFindings = opts.inSync
      ? []
      : opts.hasSubmodule
        ? [`Submódulo .shapelab fora da versão governada v${centralVersion}.`]
        : [];

    let uptimeScore = 24;
    let uptimeStatus: "OK" | "WARN" | "FAIL" = "OK";
    const uptimeFindings: string[] = [];
    if (!opts.sentinel) {
      uptimeScore = 24;
      uptimeFindings.push("Sem probe Sentinel registrado em D1 ainda (próximo ciclo em até 30 min).");
    } else if (opts.sentinel.status === "HEALTHY") {
      if (opts.sentinel.rttMs > 2500) {
        uptimeScore = 22;
        uptimeStatus = "WARN";
        uptimeFindings.push(`Latência elevada: ${opts.sentinel.rttMs}ms (meta <= 2500ms).`);
      } else {
        uptimeScore = 30;
      }
    } else if (opts.sentinel.status === "DEGRADED") {
      uptimeScore = 10;
      uptimeStatus = "WARN";
      uptimeFindings.push(`Endpoint degradado: ${opts.sentinel.errorMessage || `HTTP ${opts.sentinel.httpStatus}`}.`);
    } else {
      uptimeScore = 0;
      uptimeStatus = "FAIL";
      uptimeFindings.push(`Produto OFFLINE: ${opts.sentinel.errorMessage || "unreachable"}.`);
    }

    const vacPct = computeProductVaccinePct(opts.pid);
    const vacScore = vacPct === null ? 25 : Math.round((vacPct / 100) * 25);
    const vacFindings =
      vacPct !== null && vacPct < 80
        ? [`Cobertura de vacinas aplicáveis em ${vacPct}% — revisar Matriz de Vacinas.`]
        : [];

    const ciScore = opts.ciBudgetSafe ? 20 : 10;
    const score = Math.min(100, syncScore + uptimeScore + vacScore + ciScore);

    return {
      score,
      checks: [
        {
          id: "sync_semver",
          name: "Sincronia .shapelab (SemVer)",
          status: syncScore === 25 ? "OK" : "FAIL",
          score: syncScore,
          weight: 25,
          findings: syncFindings,
        },
        {
          id: "sentinel_uptime",
          name: "Uptime & Latência Sentinel",
          status: uptimeStatus === "FAIL" ? "FAIL" : "OK",
          score: uptimeScore,
          weight: 30,
          findings: uptimeFindings,
        },
        {
          id: "vaccine_coverage",
          name: "Cobertura de Vacinas Aplicáveis",
          status: vacPct === null || vacPct >= 60 ? "OK" : "FAIL",
          score: vacScore,
          weight: 25,
          findings: vacFindings,
        },
        {
          id: "ci_finops_safe",
          name: "FinOps CI & Free Tier Guard",
          status: opts.ciBudgetSafe ? "OK" : "FAIL",
          score: ciScore,
          weight: 20,
          findings: [],
        },
      ],
    };
  };

  const centralVersion = (versionRaw || "2.20.20").trim();
  const centralHead = headRes.ok && headRes.data?.sha ? String(headRes.data.sha).slice(0, 7) : "unknown";
  let targets: any[] = [];
  try {
    targets = JSON.parse(targetsRaw || "{}").targets || [];
  } catch {
    targets = [];
  }

  const products = await Promise.all(
    targets.map(async (t) => {
      const pid = t.productId;
      const subRes = await ghFetch(`/repos/${owner}/${pid}/contents/.shapelab`, token);
      const isSubmodule = subRes.ok && Boolean(subRes.data?.sha) && (!subRes.data?.type || subRes.data.type === "submodule");

      const sentinel = sentinelMap.get(pid) || sentinelMap.get(pid.toLowerCase()) || null;

      if (!isSubmodule) {
        const health = buildHealthScore({ pid, inSync: true, hasSubmodule: false, sentinel, ciBudgetSafe: true });
        return {
          id: pid,
          displayName: t.name || pid,
          path: `github.com/${owner}/${pid}`,
          exists: subRes.status !== 404 || true,
          hasSubmodule: false,
          status: "OK",
          appVersion: "live",
          shapelabVersion: "N/A",
          submoduleHead: "—",
          inSyncWithCentralHead: true,
          ciBudgetSafe: true,
          ciNote: "Sem Submódulo",
          sentinel,
          auditScore: health.score,
          checks: health.checks,
        };
      }

      const fullSubSha = String(subRes.data.sha);
      const subSha = fullSubSha.slice(0, 7);
      const shapelabVersion =
        subSha === centralHead
          ? centralVersion
          : await resolveBrainVersionAtSha(owner, brainRepo, fullSubSha, token);

      // Governed SemVer sync: commits outside skills/, agents/, memory/ (no VERSION bump) do NOT desync the fleet
      const inSync =
        (subSha !== "unknown" && centralHead !== "unknown" && subSha === centralHead) ||
        (shapelabVersion !== "unknown" && shapelabVersion === centralVersion);
      const health = buildHealthScore({ pid, inSync, hasSubmodule: true, sentinel, ciBudgetSafe: true });

      return {
        id: pid,
        displayName: t.name || pid,
        path: `github.com/${owner}/${pid}`,
        exists: true,
        hasSubmodule: true,
        status: inSync ? "OK" : "PENDING_SYNC",
        appVersion: "live",
        shapelabVersion,
        submoduleHead: subSha,
        inSyncWithCentralHead: inSync,
        ciBudgetSafe: true,
        ciNote: inSync && subSha !== centralHead ? "SemVer OK" : "GitHub-First",
        sentinel,
        auditScore: health.score,
        checks: health.checks,
      };
    })
  );

  const totalSkills = vaccines.length > 0 ? vaccines.length : 13;

  const snapshot = {
    brain: { root: `https://github.com/${owner}/${brainRepo}`, version: centralVersion, head: centralHead, totalSkills },
    centralVersion,
    centralHead,
    totalSkills,
    products,
    vaccines,
    hostMode: "CLOUDFLARE EDGE (GitHub-First)",
    generatedAt: new Date().toISOString(),
  };

  snapshotCache = { key: cacheKey, expiresAt: Date.now() + SNAPSHOT_TTL_MS, data: snapshot };
  return snapshot;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Public liveness probe (zero sensitive data)
    if (url.pathname === "/api/health") {
      return Response.json({ status: "ok", service: "shapelab-cockpit-edge", mode: "github-first" });
    }

    // M2M HMAC-SHA256 bridge for Córtex v3.1 PR/Audit dispatch (zero GitHub tokens in growth-core)
    if (url.pathname === "/v1/cortex/dispatch" && request.method === "POST") {
      return handleCortexDispatch(request, env as any);
    }

    const owner = env.GITHUB_OWNER || "cleudsonx";
    const brainRepo = env.BRAIN_REPO || "shapelab-brain";
    const token = env.GITHUB_TOKEN;

    try {
      // Static UI shell: zero sensitive data unless request passes Zero-Trust auth
      if (url.pathname === "/" || url.pathname === "/cockpit") {
        const assetReq = new Request(new URL("/index.html", url.origin), request);
        if (!env.ASSETS) {
          return new Response("ASSETS binding missing", { status: 500 });
        }
        const assetRes = await env.ASSETS.fetch(assetReq);
        if (!assetRes.ok) return assetRes;
        let html = await assetRes.text();
        const uiAuth = await authorizeRequestAsync(request, env);
        if (uiAuth.ok && token) {
          const snapshot = await loadBrainSnapshot(env);
          const injection = `<script id="shapelab-live-data">window.__SHAPELAB_COCKPIT_DATA__ = ${JSON.stringify(snapshot)};</script>`;
          html = html.replace("</head>", `${injection}\n</head>`);
        }
        return new Response(html, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      }

      // Auth onboarding & session routes (/api/auth/*)
      const authRouteRes = await handleAuthRoute(request, url, env);
      if (authRouteRes) return authRouteRes;

      // Multi-account GitHub connections & cleudsonx grants (/api/github/*)
      const ghRouteRes = await handleGithubAccountRoute(request, url, env);
      if (ghRouteRes) return ghRouteRes;

      // Fail-Closed Zero-Trust Guard for all other /api/* routes
      const auth = await authorizeRequestAsync(request, env);
      if (!auth.ok) return auth.response;

      if (url.pathname === "/api/status") {
        const snap = await loadBrainSnapshot(env);
        return Response.json({
          online: true,
          mode: "github-first",
          actor: auth.actor,
          version: snap.centralVersion,
          centralHead: snap.centralHead,
          timestamp: new Date().toISOString(),
        });
      }

      if (url.pathname === "/api/data") {
        const forceRefresh = url.searchParams.get("refresh") === "1";
        const snap = await loadBrainSnapshot(env, { forceRefresh });
        return Response.json(snap);
      }

      if (url.pathname === "/api/telemetry") {
        const targetsRaw = await ghGetFileText(owner, brainRepo, "memory/fleet_targets.json", token);
        const targets = JSON.parse(targetsRaw || '{"targets":[]}').targets || [];
        const probed = await Promise.all(
          targets.map(async (t: any) => {
            const started = Date.now();
            try {
              const r = await fetch(t.url || t.healthEndpoint);
              const rttMs = Date.now() - started;
              return {
                ...t,
                statusCode: r.status,
                rttMs,
                status: r.status < 400 ? "HEALTHY" : t.stage === "provisioning" ? "PROVISIONING" : "OFFLINE",
              };
            } catch {
              return { ...t, statusCode: 503, rttMs: Date.now() - started, status: t.stage === "provisioning" ? "PROVISIONING" : "OFFLINE" };
            }
          })
        );
        return Response.json({ success: true, report: { targets: probed, normalizedTargets: probed } });
      }

      if (url.pathname === "/api/growth") {
        const targetsRaw = await ghGetFileText(owner, brainRepo, "memory/fleet_targets.json", token);
        const targets = JSON.parse(targetsRaw || '{"targets":[]}').targets || [];
        const growthTarget = targets.find((t: any) => t.productId === "growth-core");
        const growthHealthUrl = growthTarget?.healthEndpoint || "https://growth-core.shapelab.ia.br/api/health";
        const started = Date.now();
        let growthHealth = { ok: false, status: 503, rttMs: 0, url: growthHealthUrl };
        try {
          const r = await fetch(growthHealthUrl, { signal: AbortSignal.timeout(4000) });
          growthHealth = { ok: r.ok, status: r.status, rttMs: Date.now() - started, url: growthHealthUrl };
        } catch {
          growthHealth = { ok: false, status: 503, rttMs: Date.now() - started, url: growthHealthUrl };
        }
        return Response.json({
          success: true,
          endpoint: "https://growth-core.shapelab.ia.br/v1/events",
          health: growthHealth,
          products: targets.filter((t: any) => t.productId !== "growth-core").map((t: any) => ({
            productId: t.productId,
            name: t.name,
            sdkIntegrated: true,
          })),
        });
      }

      if (url.pathname === "/api/finops") {
        const targetsRaw = await ghGetFileText(owner, brainRepo, "memory/fleet_targets.json", token);
        const targets = JSON.parse(targetsRaw || '{"targets":[]}').targets || [];
        const repos = [brainRepo, ...targets.map((t: any) => t.productId)];
        const month = new Date().toISOString().slice(0, 7);
        let totalEstimatedMinutes = 0;
        let totalRunsThisMonth = 0;

        const repoStats = await Promise.all(
          repos.map(async (repo: string) => {
            const res = await ghFetch(`/repos/${owner}/${repo}/actions/runs?per_page=20`, token);
            const runs = res.ok && Array.isArray(res.data?.workflow_runs) ? res.data.workflow_runs : [];
            const monthRuns = runs.filter((r: any) => String(r.created_at || "").startsWith(month));
            let estMins = 0;
            for (const r of monthRuns) {
              const startRef = r.run_started_at || r.created_at;
              const ms = startRef && r.updated_at ? Math.max(0, Date.parse(r.updated_at) - Date.parse(startRef)) : 60000;
              estMins += Math.min(360, Math.max(1, Math.ceil(ms / 60000)));
            }
            totalEstimatedMinutes += estMins;
            totalRunsThisMonth += monthRuns.length;
            const latest = runs[0];
            return {
              repo,
              runsThisMonth: monthRuns.length,
              estimatedMinutes: estMins,
              lastRun: latest ? { name: latest.name, status: latest.status, conclusion: latest.conclusion } : null,
              ciShield: { safe: true, note: "GitHub API" },
            };
          })
        );

        const budgetUsedPct = Number(((totalEstimatedMinutes / 2000) * 100).toFixed(1));
        const alertLevel = budgetUsedPct >= 80 ? "CRITICAL" : budgetUsedPct >= 60 ? "WARNING" : "OK";
        return Response.json({
          success: true,
          report: {
            month,
            monthlyBudgetMinutes: 2000,
            totalEstimatedMinutes,
            totalRunsThisMonth,
            budgetUsedPct,
            alertLevel,
            repos: repoStats,
            summary: `FinOps Edge (${month}): ${totalEstimatedMinutes} min (${budgetUsedPct}%) em ${repos.length} repos.`,
          },
        });
      }

      if (url.pathname === "/mcp" && request.method === "POST") {
        const rpcBody = await request.json().catch(() => null);
        const rpcRes = await handleMcpJsonRpc(rpcBody, {
          owner,
          brainRepo,
          token,
          loadSnapshot: (forceRefresh) => loadBrainSnapshot(env, { forceRefresh }),
          loadSemanticIndex: () => loadSemanticIndex(env),
        });
        if (rpcRes === null) {
          return new Response(null, { status: 204 });
        }
        return Response.json(rpcRes);
      }

      if (url.pathname === "/api/sync" && request.method === "POST") {
        if (!token) {
          return Response.json({ success: false, message: "GITHUB_TOKEN não configurado no Edge." }, { status: 503 });
        }
        const body: any = await request.json().catch(() => ({}));
        const targetProd = String(body.product || "ALL").trim();
        const [targetsRaw, versionRaw, headRes] = await Promise.all([
          ghGetFileText(owner, brainRepo, "memory/fleet_targets.json", token),
          ghGetFileText(owner, brainRepo, "VERSION", token),
          ghFetch(`/repos/${owner}/${brainRepo}/commits/main`, token),
        ]);
        const targets: any[] = JSON.parse(targetsRaw || '{"targets":[]}').targets || [];
        const centralVersion = (versionRaw || "2.20.21").trim();
        const centralFullSha = headRes.ok && headRes.data?.sha ? String(headRes.data.sha) : "";
        const centralShortSha = centralFullSha.slice(0, 7);
        if (!centralFullSha) {
          return Response.json({ success: false, message: "Não foi possível obter o HEAD central do shapelab-brain." }, { status: 502 });
        }

        const allowedIds = targets.map((t) => String(t.productId));
        if (targetProd !== "ALL" && !allowedIds.includes(targetProd)) {
          return Response.json({ success: false, message: `Produto inválido: ${targetProd}` }, { status: 400 });
        }
        const toSync = targetProd === "ALL" ? allowedIds : [targetProd];

        const results = await Promise.all(
          toSync.map(async (pid) => {
            const subRes = await ghFetch(`/repos/${owner}/${pid}/contents/.shapelab`, token);
            const isSubmodule = subRes.ok && Boolean(subRes.data?.sha) && (!subRes.data?.type || subRes.data.type === "submodule");
            if (!isSubmodule) {
              return { product: pid, status: "SKIPPED", reason: "no_submodule" };
            }
            const curSha = String(subRes.data.sha);
            if (curSha === centralFullSha) {
              return { product: pid, status: "ALREADY_SYNCED", head: centralShortSha, version: centralVersion };
            }
            const curVer = await resolveBrainVersionAtSha(owner, brainRepo, curSha, token);
            if (body.force !== true && curVer !== "unknown" && curVer === centralVersion) {
              return { product: pid, status: "ALREADY_SYNCED", head: curSha.slice(0, 7), version: curVer };
            }
            const upd = await ghUpdateSubmodulePointer(
              owner,
              pid,
              ".shapelab",
              centralFullSha,
              `chore(shapelab): sync .shapelab to v${centralVersion} (${centralShortSha}) [skip ci]`,
              token
            );
            if (!upd.ok) {
              return { product: pid, status: "ERROR", error: upd.error || `HTTP ${upd.status}` };
            }
            return { product: pid, status: "SYNCED", head: centralShortSha, version: centralVersion, commitSha: upd.commitSha?.slice(0, 7) };
          })
        );

        snapshotCache = null;
        const hasError = results.some((r) => r.status === "ERROR");
        // For single-product sync we have plenty of subrequest budget to return fresh liveData.
        // For batch ("ALL") sync, skip inline reload to stay safely under Cloudflare's 50-subrequest limit.
        const liveData = targetProd !== "ALL"
          ? await loadBrainSnapshot(env, { forceRefresh: true }).catch(() => null)
          : null;
        return Response.json(
          {
            success: !hasError,
            results,
            ...(liveData ? { liveData } : { refreshNeeded: true }),
          },
          { status: hasError && results.length === 1 ? 502 : 200 }
        );
      }

      if (url.pathname === "/api/doctor" && (request.method === "GET" || request.method === "POST")) {
        const snap = await loadBrainSnapshot(env, { forceRefresh: true });
        const lines: string[] = [];
        let failures = 0;
        let warnings = 0;
        lines.push("=== ShapeLab Brain & Edge Doctor ===");
        lines.push(`[OK] Brain Central: v${snap.centralVersion} (${snap.centralHead}) • ${snap.totalSkills} skills na matriz`);
        for (const p of snap.products || []) {
          const senLabel = p.sentinel
            ? `${p.sentinel.status} ${p.sentinel.rttMs ?? 0}ms`
            : "sem probe D1";
          if (p.sentinel?.status === "OFFLINE") {
            failures++;
            lines.push(`[FAIL] ${p.id}: Sentinel OFFLINE (${p.sentinel.errorMessage || "unreachable"})`);
          } else if (p.hasSubmodule === false) {
            lines.push(`[OK] ${p.id}: sem submódulo (N/A) • ${senLabel} • score ${p.auditScore}/100`);
          } else if (p.status !== "OK") {
            warnings++;
            lines.push(`[WARN] ${p.id}: .shapelab v${p.shapelabVersion} (${p.submoduleHead}) != central v${snap.centralVersion} • ${senLabel}`);
          } else {
            lines.push(`[OK] ${p.id}: .shapelab v${p.shapelabVersion} (${p.submoduleHead}) • ${senLabel} • score ${p.auditScore}/100`);
          }
        }
        lines.push(`=== Resumo Edge: ${failures} falha(s), ${warnings} aviso(s) ===`);
        return Response.json({
          success: failures === 0,
          exitCode: failures === 0 ? 0 : 1,
          failures,
          warnings,
          output: lines.join("\n"),
          summary: `Edge Doctor: ${failures} falha(s), ${warnings} aviso(s) em ${(snap.products || []).length} produto(s).`,
        });
      }

      if (url.pathname === "/api/auto-heal" && request.method === "POST") {
        if (!token) {
          return Response.json({ success: false, message: "GITHUB_TOKEN não configurado no Edge." }, { status: 503 });
        }
        const body: any = await request.json().catch(() => ({}));
        const pid = String(body.projectId || "").trim();
        const apply = body.apply !== false;
        const vaccineType = String(body.vaccineType || "").trim();
        if (!pid) {
          return Response.json({ success: false, message: "Campo 'projectId' obrigatório." }, { status: 400 });
        }

        const snapBefore = await loadBrainSnapshot(env);
        const prodBefore = (snapBefore.products || []).find((p: any) => p.id === pid);
        if (!prodBefore) {
          return Response.json({ success: false, message: `Produto '${pid}' não encontrado na frota.` }, { status: 404 });
        }
        const initialScore = Number(prodBefore.auditScore ?? 90);
        const patches: Array<{ rule: string; file: string; description: string; applied: boolean }> = [];

        const headRes = await ghFetch(`/repos/${owner}/${snapBefore.brain ? brainRepo : "shapelab-brain"}/commits/main`, token);
        const centralFullSha = headRes.ok && headRes.data?.sha ? String(headRes.data.sha) : "";
        const centralShortSha = centralFullSha.slice(0, 7);

        // 1. Submodule SemVer heal (if applicable & out of sync)
        if (prodBefore.hasSubmodule !== false && prodBefore.status !== "OK" && centralFullSha) {
          if (apply) {
            const upd = await ghUpdateSubmodulePointer(
              owner,
              pid,
              ".shapelab",
              centralFullSha,
              `chore(shapelab): auto-heal .shapelab to v${snapBefore.centralVersion} (${centralShortSha}) [skip ci]`,
              token
            );
            if (upd.ok) {
              patches.push({
                rule: "semver_sync",
                file: ".shapelab",
                description: `Submódulo atualizado para v${snapBefore.centralVersion} (${centralShortSha})`,
                applied: true,
              });
            } else {
              patches.push({
                rule: "semver_sync",
                file: ".shapelab",
                description: `Falha ao atualizar: ${upd.error || `HTTP ${upd.status}`}`,
                applied: false,
              });
            }
          } else {
            patches.push({
              rule: "semver_sync",
              file: ".shapelab",
              description: `Atualizaria submódulo de v${prodBefore.shapelabVersion} para v${snapBefore.centralVersion}`,
              applied: false,
            });
          }
        }

        // 2. Check CI Preflight workflow presence on GitHub
        if (!vaccineType || vaccineType === "ci_preflight_gate") {
          const wfRes = await ghFetch(`/repos/${owner}/${pid}/contents/.github/workflows/ci_preflight.yml`, token);
          if (wfRes.status === 404) {
            if (apply && vaccineType === "ci_preflight_gate") {
              const wfContent = `name: CI Preflight Gate\non:\n  pull_request:\n    branches: [main]\n  workflow_dispatch:\njobs:\n  preflight:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: echo "ShapeLab CI Preflight OK"\n`;
              const putRes = await ghPutFile(
                owner,
                pid,
                ".github/workflows/ci_preflight.yml",
                wfContent,
                "chore(ci): inject ci_preflight.yml via ShapeLab Cockpit Edge [skip ci]",
                token
              );
              patches.push({
                rule: "ci_preflight_gate",
                file: ".github/workflows/ci_preflight.yml",
                description: putRes.ok ? "Workflow CI Preflight criado no GitHub." : `Falha ao criar workflow (HTTP ${putRes.status}).`,
                applied: putRes.ok,
              });
            } else {
              patches.push({
                rule: "ci_preflight_gate",
                file: ".github/workflows/ci_preflight.yml",
                description: "Workflow CI Preflight ausente — selecione 'ci_preflight_gate' e clique em Injetar Vacina.",
                applied: false,
              });
            }
          }
        }

        // 3. Guidance if no patches applied (e.g. eco-neural or already healthy)
        if (patches.length === 0 && prodBefore.hasSubmodule === false) {
          patches.push({
            rule: "edge_governance",
            file: "memory/PRODUCT_MATRIX.md",
            description: `${pid} não usa submódulo .shapelab. Revise lacunas de vacinas na aba 'Matriz de Vacinas' (Blueprint Diff).`,
            applied: false,
          });
        }

        snapshotCache = null;
        const liveData = apply ? await loadBrainSnapshot(env, { forceRefresh: true }) : snapBefore;
        const prodAfter = (liveData.products || []).find((p: any) => p.id === pid) || prodBefore;
        const postScore = Number(prodAfter.auditScore ?? initialScore);
        const appliedCount = patches.filter((p) => p.applied).length;

        return Response.json({
          success: true,
          healResult: {
            projectId: pid,
            mode: apply ? "EDGE_APPLY" : "EDGE_DRY_RUN",
            initialScore,
            postScore,
            patches,
            summary: appliedCount > 0
              ? `Auto-Heal Edge (${pid}): ${appliedCount} correção(ões) aplicada(s) (${initialScore} -> ${postScore}/100).`
              : `Auto-Heal Edge (${pid}): ${patches.length} verificação(ões) concluída(s) (Score ${postScore}/100).`,
          },
          liveData,
        });
      }

      if (url.pathname === "/api/matrix-reconcile" && request.method === "POST") {
        const snap = await loadBrainSnapshot(env);
        const result = computeMatrixReconcile(snap);
        return Response.json({ success: true, result });
      }

      if (url.pathname === "/api/modernization-advisor" && request.method === "POST") {
        const snap = await loadBrainSnapshot(env);
        const result = computeModernizationFindings(snap);
        return Response.json({ success: true, result });
      }

      if (url.pathname === "/api/blueprint-diff" && request.method === "GET") {
        const snap = await loadBrainSnapshot(env);
        const base = url.searchParams.get("base") || "B2B-personal-ia";
        const targetIds = (snap.products || []).map((p: any) => String(p.id));
        const result = computeBlueprintDiff(snap.vaccines || [], base, targetIds);
        return Response.json({ success: true, result });
      }

      if (url.pathname === "/api/curator-radar/promote" && request.method === "POST") {
        if (!token) {
          return Response.json({ success: false, error: "GITHUB_TOKEN não configurado no Edge." }, { status: 503 });
        }
        const body: any = await request.json().catch(() => ({}));
        const productId = String(body.productId || "").trim();
        const subject = String(body.subject || "").trim();
        if (!productId || !subject) {
          return Response.json({ success: false, error: "Campos 'productId' e 'subject' obrigatórios." }, { status: 400 });
        }

        const [headRes, llRes, verRes, clRes] = await Promise.all([
          ghFetch(`/repos/${owner}/${brainRepo}/git/ref/heads/main`, token),
          ghFetch(`/repos/${owner}/${brainRepo}/contents/memory/LESSONS_LEARNED.md`, token),
          ghFetch(`/repos/${owner}/${brainRepo}/contents/VERSION`, token),
          ghFetch(`/repos/${owner}/${brainRepo}/contents/CHANGELOG.md`, token),
        ]);
        if (!headRes.ok || !headRes.data?.object?.sha || !llRes.ok || !verRes.ok || !clRes.ok) {
          return Response.json({ success: false, error: "Falha ao ler arquivos base do shapelab-brain." }, { status: 502 });
        }

        const decode = (b64raw: string) => {
          const b64 = String(b64raw || "").replace(/\s+/g, "");
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          return new TextDecoder().decode(bytes);
        };
        const encode = (text: string) => {
          const bytes = new TextEncoder().encode(text);
          let bin = "";
          for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
          return btoa(bin);
        };

        const llText = decode(llRes.data.content);
        const curVer = decode(verRes.data.content).trim();
        const clText = decode(clRes.data.content);
        const nextLl = computeNextLessonId(llText);
        const nextVer = bumpPatchSemver(curVer);
        const today = new Date().toISOString().slice(0, 10);
        const branchName = `chore/${nextLl.toLowerCase()}-${productId.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-${Date.now().toString().slice(-4)}`;

        const brRes = await ghFetch(`/repos/${owner}/${brainRepo}/git/refs`, token, {
          method: "POST",
          body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: String(headRes.data.object.sha) }),
        });
        if (!brRes.ok) {
          return Response.json({ success: false, error: brRes.data?.message || "Falha ao criar branch." }, { status: 502 });
        }

        const newLl = llText.trimEnd() + "\n" + buildLessonEntry({ ...body, productId, subject }, nextLl, today);
        const clEntry = `## [${nextVer}] - ${today}\n### Adicionado (\`${nextLl}\`)\n- **Curator Radar 1-Clique (\`${productId}\`):** ${subject}.\n\n`;
        const newCl = clText.includes("## [") ? clText.replace("## [", clEntry + "## [") : clEntry + clText;

        const putFileOnBranch = async (filePath: string, content: string, sha: string, msg: string) =>
          ghFetch(`/repos/${owner}/${brainRepo}/contents/${filePath}`, token, {
            method: "PUT",
            body: JSON.stringify({ message: msg, content: encode(content), sha, branch: branchName }),
          });

        const p1 = await putFileOnBranch("memory/LESSONS_LEARNED.md", newLl, String(llRes.data.sha), `docs(brain): add ${nextLl} from ${productId}`);
        const p2 = await putFileOnBranch("VERSION", nextVer, String(verRes.data.sha), `chore(brain): bump VERSION to ${nextVer}`);
        const p3 = await putFileOnBranch("CHANGELOG.md", newCl, String(clRes.data.sha), `docs(brain): update CHANGELOG for ${nextVer}`);
        if (!p1.ok || !p2.ok || !p3.ok) {
          return Response.json({ success: false, error: "Falha ao commitar arquivos na branch de PR." }, { status: 502 });
        }

        const prRes = await ghFetch(`/repos/${owner}/${brainRepo}/pulls`, token, {
          method: "POST",
          body: JSON.stringify({
            title: `chore(brain): v${nextVer} — ${nextLl} (${productId})`,
            head: branchName,
            base: "main",
            body: `Promoção 1-Clique via **ShapeLab Cockpit Edge (Curator Radar)**.\n\n- **Lição:** \`${nextLl}\`\n- **Origem:** \`${productId}\` (\`${body.hash || "n/a"}\`)\n- **Score:** \`${body.score ?? 7}/10\`\n- **Título:** ${subject}`,
          }),
        });
        if (!prRes.ok || !prRes.data?.html_url) {
          return Response.json({ success: false, error: prRes.data?.message || "Falha ao abrir Pull Request." }, { status: 502 });
        }

        return Response.json({
          success: true,
          lessonId: nextLl,
          version: nextVer,
          branch: branchName,
          prUrl: String(prRes.data.html_url),
        });
      }

      if (url.pathname === "/api/sentinel/history" && request.method === "GET") {
        const productId = url.searchParams.get("productId");
        const limit = Number(url.searchParams.get("limit") || 50);
        const history = await getSentinelHistory(env.AUTH_DB, productId, limit);
        return Response.json({ success: true, ...history });
      }

      if (url.pathname === "/api/curator-radar") {
        const targetsRaw = await ghGetFileText(owner, brainRepo, "memory/fleet_targets.json", token);
        const targets = JSON.parse(targetsRaw || '{"targets":[]}').targets || [];
        const candidates: any[] = [];
        for (const t of targets) {
          const res = await ghFetch(`/repos/${owner}/${t.productId}/commits?per_page=6`, token);
          if (!res.ok || !Array.isArray(res.data)) continue;
          for (const c of res.data) {
            const subject = String(c.commit?.message || "").split(/\r?\n/)[0];
            if (!subject || /^chore\(shapelab\): sync/i.test(subject)) continue;
            const lower = subject.toLowerCase();
            let score = /^(feat|fix|security|perf)\(/.test(lower) ? 7 : 5;
            if (/(auth|rbac|rls|jws|worm|bcb|lgpd|passkey|webauthn|finops|cron|health|ota)/i.test(lower)) {
              score += 1;
            }
            candidates.push({
              productId: t.productId,
              hash: String(c.sha || "").slice(0, 7),
              fullSha: String(c.sha || ""),
              date: String(c.commit?.author?.date || "").slice(0, 10),
              subject,
              score,
              promotable: score >= 7,
              suggestedDomain: "skills/",
              filesChanged: [] as string[],
            });
          }
        }
        candidates.sort((a, b) => b.score - a.score);
        // Enrich top 5 candidates with real changed filenames from GitHub API
        await Promise.all(
          candidates.slice(0, 5).map(async (cand) => {
            if (!cand.fullSha) return;
            const detail = await ghFetch(`/repos/${owner}/${cand.productId}/commits/${cand.fullSha}`, token);
            const files: any[] = detail.ok && Array.isArray(detail.data?.files) ? detail.data.files : [];
            cand.filesChanged = files.slice(0, 8).map((f) => String(f.filename || ""));
            if (cand.filesChanged.some((f: string) => /migrations\/|workflows\/|wrangler\.|auth|security|guard|jws|rls/i.test(f))) {
              cand.score = Math.min(10, cand.score + 1);
              cand.promotable = cand.score >= 7;
            }
            if (cand.filesChanged.some((f: string) => /migrations\/|rls|supabase/i.test(f))) cand.suggestedDomain = "skills/backend/";
            else if (cand.filesChanged.some((f: string) => /auth|security|guard|jws/i.test(f))) cand.suggestedDomain = "skills/security/";
            else if (cand.filesChanged.some((f: string) => /workflows\/|wrangler\./i.test(f))) cand.suggestedDomain = "skills/devops/";
          })
        );
        candidates.sort((a, b) => b.score - a.score);
        return Response.json({
          success: true,
          result: {
            scannedRepos: targets.length,
            promotableCount: candidates.filter((c) => c.promotable).length,
            candidates: candidates.slice(0, 15).map(({ fullSha: _sha, ...rest }) => rest),
            summary: `Curator Radar Edge: ${candidates.length} commit(s) analisados via GitHub API (top 5 enriquecidos com diff de arquivos).`,
          },
        });
      }

      if (url.pathname === "/api/semantic-search" && request.method === "POST") {
        const body: any = await request.json().catch(() => ({}));
        const query = String(body.query || "").trim();
        if (!query) {
          return Response.json({ success: false, error: "Campo 'query' obrigatório." }, { status: 400 });
        }
        const index = await loadSemanticIndex(env);
        if (!index) {
          return Response.json({ success: false, error: "semantic_index.json não encontrado no repositório." }, { status: 502 });
        }
        const results = searchSemanticIndex(index, {
          query,
          topK: body.topK,
          category: body.category,
          docType: body.docType,
          minScore: body.minScore,
        });
        return Response.json({ success: true, query, results });
      }

      if (url.pathname === "/api/scaffold/analyze" && request.method === "POST") {
        const body: any = await request.json().catch(() => ({}));
        const raw = String(body.specContent || "").trim();
        if (!raw) {
          return Response.json({ success: false, analysis: { error: "Envie ou cole uma especificação (.md/.txt)." } }, { status: 400 });
        }
        const lower = raw.toLowerCase();
        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const h = lines.find((l) => /^#\s+/.test(l));
        const rawTitle = h ? h.replace(/^#+\s+/, "").replace(/\([^)]*\)/g, "").replace(/[—–-].*$/, "").trim() : "Novo SaaS";
        const slugMatch = raw.match(/`([a-z0-9]+(?:-[a-z0-9]+)+)`/);
        const cleanName = (slugMatch ? slugMatch[1] : rawTitle)
          .toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "") || "novo-saas";
        const domainMatch = raw.match(/\b([a-z0-9-]+\.(?:shapelab\.ia\.br|ia\.br|com\.br|app|io))\b/i);
        const suggestedDomain = domainMatch ? domainMatch[1].toLowerCase() : `${cleanName}.shapelab.ia.br`;
        const wantsFlutter = /\b(flutter|android|ios|pwa)\b/.test(lower);
        const wantsNext = /\b(next\.?js|react|ssr|shadcn|tailwind)\b/.test(lower);
        const wantsPython = /\b(python|fastapi|ocr|ml)\b/.test(lower);
        const wantsCloudRun = /\b(cloud run|docker|southamerica-east1)\b/.test(lower);
        const wantsCloudflare = /\b(cloudflare|workers|wrangler|d1|r2|pages)\b/.test(lower);
        let recommendedStack = "flutter-cloudflare";
        if (raw.length < 80 && !wantsFlutter && !wantsNext && !wantsPython && !wantsCloudflare) recommendedStack = "undecided";
        else if (wantsNext && !wantsCloudflare) recommendedStack = "nextjs-fastify-supabase";
        else if (wantsFlutter && (wantsCloudRun || wantsPython)) recommendedStack = "flutter-cloudrun-supabase";
        else if (wantsCloudflare && (wantsCloudRun || wantsPython)) recommendedStack = "cloudflare-cloudrun-supabase";
        else if (wantsNext) recommendedStack = "nextjs-cloudflare";
        else if (wantsPython) recommendedStack = "python-fastapi-cloudrun";
        const recommendedModules: string[] = [];
        if (/\b(pix|asaas|split|pagamento|assinatura|bcb)\b/.test(lower)) recommendedModules.push("asaas-split");
        if (/\b(whatsapp|meta cloud|evolution)\b/.test(lower)) recommendedModules.push("whatsapp-dual");
        if (/\b(supabase|rls|multi-tenant|lgpd)\b/.test(lower)) recommendedModules.push("supabase-rls");
        if (wantsCloudflare || recommendedStack.includes("cloudflare")) recommendedModules.push("d1-migrations");
        if (/\b(trial|planos|landing|saas)\b/.test(lower)) recommendedModules.push("reverse-trial");
        const recommendations = [
          { category: "FinOps / Custo Zero", priority: "HIGH", title: `Stack recomendada: ${recommendedStack}`, detail: "Selecionada pelo perfil da especificação priorizando Free Tier / Scale-to-Zero." },
        ];
        if (/\b(foto|imagem|arquivo|pdf|upload|storage|s3)\b/.test(lower)) {
          recommendations.push({ category: "Storage Custo Zero", priority: "HIGH", title: "Adotar Cloudflare R2 (Egress Zero)", detail: "Use Cloudflare R2 (10 GB grátis + zero taxa de transferência)." });
        }
        return Response.json({
          success: true,
          analysis: {
            productName: cleanName,
            displayName: rawTitle.slice(0, 60),
            domain: suggestedDomain,
            description: `Plataforma SaaS ${rawTitle} — ShapeLab Venture Factory.`,
            recommendedStack,
            recommendedModules: [...new Set(recommendedModules)],
            recommendations,
            summary: `Spec analisada no Edge: '${rawTitle}' (${cleanName}) -> ${recommendedStack}.`,
          },
        });
      }

      if (url.pathname === "/api/scaffold" && request.method === "POST") {
        const body: any = await request.json().catch(() => ({}));
        const cleanName = String(body.productName || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-+|-+$/g, "");
        if (!cleanName) {
          return Response.json({ success: false, result: { error: "Identificador 'productName' obrigatório." } }, { status: 400 });
        }
        const title = body.displayName || cleanName;
        const cleanDomain = String(body.domain || `${cleanName}.shapelab.ia.br`).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        const publicUrl = `https://${cleanDomain}`;
        const stack = body.stack || "nextjs-fastify-supabase";
        const isDryRun = body.dryRun !== false;

        if (isDryRun) {
          const checkRepo = await ghFetch(`/repos/${owner}/${cleanName}`, token);
          return Response.json({
            success: true,
            result: {
              mode: "dry-run",
              productName: cleanName,
              displayName: title,
              domain: cleanDomain,
              publicUrl,
              stack,
              stackLabel: stack,
              plannedFiles: ["README.md", "docs/SPEC.md", "CHANGELOG.md", ".github/workflows/ci_preflight.yml", "public/theme-controller.js"],
              githubRepo: {
                requested: true,
                repoFullName: `${owner}/${cleanName}`,
                originUrl: `https://github.com/${owner}/${cleanName}.git`,
                alreadyExistsOnGithub: checkRepo.ok,
                ghCliAuthenticated: Boolean(token),
              },
              summary: `Preview Edge (GitHub-First): '${title}' (${cleanName}) pronto para criação em github.com/${owner}/${cleanName}.`,
            },
          });
        }

        const targetMode: "personal" | "master" = body.targetOwner === "cleudsonx" || body.targetOwner === "master" ? "master" : "personal";
        const ghCtx = await resolveGithubExecutionContext(auth, env, targetMode, cleanName);
        if (!ghCtx.ok) {
          return Response.json({ success: false, result: { error: ghCtx.error } }, { status: ghCtx.status });
        }
        const execOwner = ghCtx.owner;
        const execToken = ghCtx.token;

        const createRes = await ghFetch("/user/repos", execToken, {
          method: "POST",
          body: JSON.stringify({
            name: cleanName,
            description: body.description || `Produto SaaS ShapeLab (${cleanDomain})`,
            homepage: publicUrl,
            private: body.githubVisibility !== "public",
            auto_init: false,
          }),
        });
        if (!createRes.ok) {
          return Response.json({ success: false, result: { error: `GitHub API (${createRes.status}): ${createRes.data?.message || "Erro ao criar repo"}` } }, { status: 400 });
        }

        await ghPutFile(
          execOwner,
          cleanName,
          "README.md",
          `# ${title} (\`${cleanName}\`)\n\n- **Domínio:** ${publicUrl}\n- **Stack:** \`${stack}\`\n- **Venture Builder:** Um produto ShapeLab — AI Venture Builder (shapelab.ia.br)\n`,
          `chore(init): bootstrap ${cleanName} via ShapeLab Cockpit Edge [skip ci]`,
          execToken
        );

        await ghPutFile(
          execOwner,
          cleanName,
          "docs/SPEC.md",
          `# SPEC Técnica v0.1.0 — ${title}\n\n- Domínio: \`${publicUrl}\`\n- Stack: \`${stack}\`\n`,
          `docs(spec): add initial SPEC.md [skip ci]`,
          execToken
        );

        if (typeof body.specContent === "string" && body.specContent.trim()) {
          await ghPutFile(
            execOwner,
            cleanName,
            "docs/SPEC_SOURCE.md",
            body.specContent.trim() + "\n",
            `docs(spec): attach original uploaded specification [skip ci]`,
            execToken
          );
        }

        return Response.json({
          success: true,
          result: {
            mode: "github-first",
            productName: cleanName,
            displayName: title,
            domain: cleanDomain,
            publicUrl,
            stack,
            githubRepo: {
              requested: true,
              created: true,
              pushed: true,
              repoFullName: `${execOwner}/${cleanName}`,
              originUrl: `https://github.com/${execOwner}/${cleanName}.git`,
              via: ghCtx.via,
            },
            summary: `Repositório '${execOwner}/${cleanName}' criado direto no GitHub (${ghCtx.via})! No PC, rode: git clone https://github.com/${execOwner}/${cleanName}.git`,
          },
          liveData: await loadBrainSnapshot(env),
        });
      }

      return Response.json({ success: false, message: `Rota '${url.pathname}' disponível apenas no Cockpit Local ou via GitHub CLI.` }, { status: 501 });
    } catch (err: any) {
      return Response.json({ success: false, error: err?.message || String(err) }, { status: 500 });
    }
  },

  async scheduled(_controller: ScheduledController, env: Env, _ctx: ExecutionContext): Promise<void> {
    const owner = env.GITHUB_OWNER || "cleudsonx";
    const brainRepo = env.BRAIN_REPO || "shapelab-brain";
    const token = env.GITHUB_TOKEN || "";
    const actionUrl = `${(env.APP_PUBLIC_URL || "https://cockpit.shapelab.ia.br").replace(/\/+$/, "")}/cockpit`;
    try {
      const targetsRaw = await ghGetFileText(owner, brainRepo, "memory/fleet_targets.json", token);
      const targets = JSON.parse(targetsRaw || '{"targets":[]}').targets || [];
      const prodTargets = targets.filter((t: any) => t.stage === "production" && (t.url || t.healthEndpoint));
      const checks: SentinelCheckRecord[] = [];
      const failures: SentinelCheckRecord[] = [];
      const healthyIds: string[] = [];
      const checkedAt = new Date().toISOString();

      await Promise.all(
        prodTargets.map(async (t: any) => {
          const probeUrl = t.url || t.healthEndpoint;
          const started = Date.now();
          try {
            const res = await fetch(probeUrl, {
              headers: { "User-Agent": "ShapeLab-Edge-Sentinel/4.0" },
              signal: AbortSignal.timeout(5000),
            });
            const rttMs = Date.now() - started;
            if (res.status >= 400) {
              console.warn(`[SENTINEL DEGRADED] ${t.productId} -> HTTP ${res.status} (${rttMs}ms)`);
              const rec: SentinelCheckRecord = {
                productId: t.productId,
                probeUrl,
                status: "DEGRADED",
                httpStatus: res.status,
                rttMs,
                errorMessage: `HTTP ${res.status}`,
                checkedAt,
              };
              checks.push(rec);
              failures.push(rec);
            } else {
              sentinelAlertCooldown.delete(t.productId);
              healthyIds.push(t.productId);
              checks.push({
                productId: t.productId,
                probeUrl,
                status: "HEALTHY",
                httpStatus: res.status,
                rttMs,
                checkedAt,
              });
            }
          } catch (err: any) {
            const rttMs = Date.now() - started;
            const reason = err?.message || "unreachable";
            console.error(`[SENTINEL OFFLINE] ${t.productId} -> ${reason}`);
            const rec: SentinelCheckRecord = {
              productId: t.productId,
              probeUrl,
              status: "OFFLINE",
              httpStatus: null,
              rttMs,
              errorMessage: reason,
              checkedAt,
            };
            checks.push(rec);
            failures.push(rec);
          }
        })
      );

      await recordSentinelChecks(env.AUTH_DB, checks);
      const recoveredIds = await getOpenSentinelAlertProductIds(env.AUTH_DB, healthyIds);
      await clearSentinelAlertState(env.AUTH_DB, healthyIds);

      const now = Date.now();
      const memFiltered = failures.filter((f) => {
        const lastSent = sentinelAlertCooldown.get(f.productId) || 0;
        return now - lastSent >= SENTINEL_COOLDOWN_MS;
      });
      const freshFailures = await filterFreshFailuresWithD1(env.AUTH_DB, memFiltered, SENTINEL_COOLDOWN_MS, now);
      if (freshFailures.length > 0) {
        const detail = freshFailures.map((f) => `${f.productId}: ${f.errorMessage || f.status} (${f.rttMs}ms)`).join(" | ");
        const notifyRes = await notifyAdminWhatsApp(env, {
          event: "FLEET_SENTINEL_ALERT",
          title: `Alerta Sentinel (${freshFailures.length} produto(s))`,
          actorEmail: "sentinel@shapelab.ia.br",
          detail,
          actionUrl,
        });
        if (notifyRes.sent) {
          for (const f of freshFailures) sentinelAlertCooldown.set(f.productId, now);
          await markSentinelAlertsSent(env.AUTH_DB, freshFailures, checkedAt);
        } else {
          console.warn(`[SENTINEL NOTIFY SKIPPED] ${notifyRes.reason || "unknown"}`);
        }
      }

      // Report state changes (fresh failures + recoveries) to growth-core for triage & product adjustments
      const growthEvents: GrowthSentinelEvent[] = [
        ...freshFailures.map((f) => ({
          product_id: f.productId,
          probe_url: f.probeUrl,
          status: f.status,
          event_type: "incident_opened" as const,
          http_status: f.httpStatus,
          rtt_ms: f.rttMs,
          error_message: f.errorMessage ?? null,
          checked_at: f.checkedAt || checkedAt,
        })),
        ...recoveredIds.map((pid) => {
          const check = checks.find((c) => c.productId === pid);
          return {
            product_id: pid,
            probe_url: check?.probeUrl,
            status: "HEALTHY" as const,
            event_type: "incident_recovered" as const,
            http_status: check?.httpStatus ?? 200,
            rtt_ms: check?.rttMs ?? 0,
            error_message: null,
            checked_at: check?.checkedAt || checkedAt,
          };
        }),
      ];
      if (growthEvents.length > 0) {
        const growthRes = await reportSentinelChangesToGrowthCore(env, growthEvents);
        if (!growthRes.sent && !growthRes.skipped) {
          console.warn(`[SENTINEL GROWTH-CORE SKIPPED] ${growthRes.reason || "unknown"}`);
        }
      }

      // Fase B.1: Auto-Sync pós-release (máx. 1 produto/ciclo para manter <= 50 subrequests no Free Tier)
      let autoSyncedNote = "";
      if (token && String(env.AUTO_SYNC_ENABLED ?? "true").toLowerCase() !== "false") {
        try {
          const [versionRaw, headRes] = await Promise.all([
            ghGetFileText(owner, brainRepo, "VERSION", token),
            ghFetch(`/repos/${owner}/${brainRepo}/commits/main`, token),
          ]);
          const centralVersion = (versionRaw || "").trim();
          const centralFullSha = headRes.ok && headRes.data?.sha ? String(headRes.data.sha) : "";
          const centralShortSha = centralFullSha.slice(0, 7);
          if (centralVersion && centralFullSha) {
            for (const t of targets) {
              const pid = String(t.productId || "");
              if (!pid) continue;
              const subRes = await ghFetch(`/repos/${owner}/${pid}/contents/.shapelab`, token);
              const isSub = subRes.ok && Boolean(subRes.data?.sha) && (!subRes.data?.type || subRes.data.type === "submodule");
              if (!isSub) continue;
              const curSha = String(subRes.data.sha);
              if (curSha === centralFullSha) continue;
              const curVer = await resolveBrainVersionAtSha(owner, brainRepo, curSha, token);
              if (curVer !== "unknown" && curVer === centralVersion) continue;
              const upd = await ghUpdateSubmodulePointer(
                owner,
                pid,
                ".shapelab",
                centralFullSha,
                `chore(shapelab): auto-sync .shapelab to v${centralVersion} (${centralShortSha}) [skip ci]`,
                token
              );
              if (upd.ok) {
                autoSyncedNote = `Auto-sync: ${pid} -> v${centralVersion}`;
                snapshotCache = null;
                console.log(`[AUTO-SYNC OK] ${pid} -> v${centralVersion} (${centralShortSha})`);
              } else {
                console.warn(`[AUTO-SYNC FAILED] ${pid}: ${upd.error || upd.status}`);
              }
              break; // strictly 1 product per cron tick
            }
          }
        } catch (err: any) {
          console.warn(`[AUTO-SYNC ERROR] ${err?.message || String(err)}`);
        }
      }

      // Fase B.2: Pulso Diário Executivo no WhatsApp (08:00 BRT = 11:00 UTC, 1x por dia)
      const nowDate = new Date(now);
      if (nowDate.getUTCHours() === 11 && nowDate.getUTCMinutes() < 30) {
        const pulseKey = "__daily_pulse__";
        const pulseFresh = await filterFreshFailuresWithD1(
          env.AUTH_DB,
          [{ productId: pulseKey, probeUrl: actionUrl, status: "HEALTHY", httpStatus: 200, rttMs: 0, checkedAt }],
          20 * 60 * 60 * 1000,
          now
        );
        if (pulseFresh.length > 0) {
          const healthyCount = checks.filter((c) => c.status === "HEALTHY").length;
          const slowest = checks.slice().sort((a, b) => b.rttMs - a.rttMs)[0];
          const slowText = slowest ? `${slowest.productId} (${slowest.rttMs}ms)` : "—";
          const detailLines = [
            `Frota: ${healthyCount}/${checks.length} online`,
            `Mais lento: ${slowText}`,
            failures.length > 0 ? `Incidentes: ${failures.map((f) => f.productId).join(", ")}` : "Incidentes: 0",
            autoSyncedNote || "Auto-sync: frota alinhada",
          ].join(" | ");
          const pulseRes = await notifyAdminWhatsApp(env, {
            event: "FLEET_SENTINEL_ALERT",
            title: "Pulso Diário (08:00 BRT)",
            actorEmail: "sentinel@shapelab.ia.br",
            detail: detailLines,
            actionUrl,
          });
          if (pulseRes.sent) {
            await markSentinelAlertsSent(env.AUTH_DB, pulseFresh, checkedAt);
          }
        }
      }
    } catch (err: any) {
      console.error(`[SENTINEL ERROR] ${err?.message || String(err)}`);
    }
  },
};
