/**
 * ShapeLab Cockpit Edge — Córtex v3.0 M2M PR Dispatch Bridge
 * Receives HMAC-SHA256 signed commands from growth-core (POST /v1/cortex/dispatch)
 * so GitHub write tokens NEVER live inside the public-facing growth-core Worker.
 */

const MAX_SKEW_SECONDS = 300;

const PRODUCT_REPO_MAP: Record<string, string> = {
  "growth-core": "growth-core",
  reformai: "ReformAI",
  "b2b-personal-ia": "B2B-personal-ia",
  "mecanic-saas": "mecanic-saas",
  "petloop-saas": "petloop-saas",
  "sindico-saas": "sindico-saas",
  "oraculo-virtual": "oraculo-virtual",
  "smart-ev-hub": "Smart-EV-Hub",
  "eco-neural": "eco-neural",
};

function cleanEnv(value?: string): string {
  return (value ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    out[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return out;
}

export async function verifyCortexHmac(
  secret: string,
  timestampHeader: string | null,
  signatureHeader: string | null,
  rawBody: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<boolean> {
  if (!secret || !timestampHeader || !signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  if (!/^\d+$/.test(timestampHeader.trim())) return false;
  const ts = Number(timestampHeader.trim());
  if (!Number.isSafeInteger(ts) || Math.abs(nowSeconds - ts) > MAX_SKEW_SECONDS) return false;

  const sigBytes = hexToBytes(signatureHeader.slice(7).trim());
  if (!sigBytes) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  return crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(`${timestampHeader.trim()}.${rawBody}`));
}

export function resolveTargetRepo(productId: string): string {
  const key = String(productId || "").trim().toLowerCase();
  return PRODUCT_REPO_MAP[key] || key;
}

function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function createAuditPrOnGithub(params: {
  owner: string;
  repo: string;
  token: string;
  branch: string;
  runId: string;
  productId: string;
  diffSummary: string;
  fetchImpl: typeof fetch;
}): Promise<{ ok: boolean; pr_url?: string; status: string; error?: string }> {
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${params.token}`,
    "User-Agent": "ShapeLab-Cockpit-Edge-Cortex/3.1",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
  const api = `https://api.github.com/repos/${params.owner}/${params.repo}`;

  // 1. Read main branch head SHA
  const refRes = await params.fetchImpl(`${api}/git/ref/heads/main`, { headers });
  if (!refRes.ok) {
    return { ok: false, status: `gh_ref_${refRes.status}`, error: "Failed to read heads/main" };
  }
  const refData = (await refRes.json()) as { object?: { sha?: string } };
  const baseSha = refData?.object?.sha;
  if (!baseSha) return { ok: false, status: "gh_ref_missing_sha" };

  // 2. Create branch (never pushes directly to main)
  const createRefRes = await params.fetchImpl(`${api}/git/refs`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ref: `refs/heads/${params.branch}`, sha: baseSha }),
  });
  if (!createRefRes.ok && createRefRes.status !== 422) {
    return { ok: false, status: `gh_branch_${createRefRes.status}` };
  }

  // 3. Commit Córtex run audit spec into branch
  const filePath = `.cortex/runs/${params.runId.slice(0, 12)}.md`;
  const md = [
    `# Córtex v3.1 — Run \`${params.runId}\``,
    "",
    `- **Produto:** \`${params.productId}\``,
    `- **Branch:** \`${params.branch}\``,
    `- **Gerado em:** ${new Date().toISOString()}`,
    "",
    "## Resumo da Mudança Recomendada",
    params.diffSummary || "_Sem resumo adicional._",
    "",
    "> **Nota de Governança:** Este PR foi aberto pelo `cockpit-edge` via ponte HMAC M2M (Zero-Trust). Merge apenas após CI verde e revisão humana.",
    "",
  ].join("\n");

  const putRes = await params.fetchImpl(`${api}/contents/${filePath}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: `chore(cortex): track autonomous run ${params.runId.slice(0, 8)} [skip ci]`,
      content: toBase64Utf8(md),
      branch: params.branch,
    }),
  });
  if (!putRes.ok) {
    return { ok: false, status: `gh_put_${putRes.status}` };
  }

  // 4. Open Pull Request
  const prRes = await params.fetchImpl(`${api}/pulls`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      title: `[Córtex v3.1] ${params.productId}: run ${params.runId.slice(0, 8)}`,
      head: params.branch,
      base: "main",
      body: md,
    }),
  });
  if (!prRes.ok) {
    return { ok: false, status: `gh_pr_${prRes.status}` };
  }
  const prData = (await prRes.json()) as { html_url?: string };
  return { ok: true, status: "pr_created", pr_url: prData.html_url };
}

export async function handleCortexDispatch(
  request: Request,
  env: {
    GROWTH_CORE_SENTINEL_SECRET?: string;
    JWT_SECRET?: string;
    GITHUB_OWNER?: string;
    GITHUB_TOKEN?: string;
    AUTH_DB?: any;
  },
  options: { fetchImpl?: typeof fetch; nowSeconds?: number } = {}
): Promise<Response> {
  const secret = cleanEnv(env.GROWTH_CORE_SENTINEL_SECRET || env.JWT_SECRET);
  if (!secret) {
    return Response.json({ error: "Cortex bridge secret not configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  if (rawBody.length > 32_768) {
    return Response.json({ error: "Payload too large" }, { status: 413 });
  }

  const valid = await verifyCortexHmac(
    secret,
    request.headers.get("X-Timestamp"),
    request.headers.get("X-Signature"),
    rawBody,
    options.nowSeconds
  );
  if (!valid) {
    return Response.json({ error: "Invalid HMAC signature or expired timestamp" }, { status: 401 });
  }

  let body: {
    action?: "create_pr" | "auto_merge" | "rollback";
    runId?: string;
    productId?: string;
    branch?: string;
    diffSummary?: string;
    prUrl?: string | null;
  };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body?.action || !body?.runId || !body?.productId) {
    return Response.json({ error: "action, runId and productId are required" }, { status: 400 });
  }
  if (!["create_pr", "auto_merge", "rollback"].includes(body.action)) {
    return Response.json({ error: "Unsupported action" }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const repo = resolveTargetRepo(body.productId);
  const owner = cleanEnv(env.GITHUB_OWNER) || "cleudsonx";
  const branch = (body.branch || `cortex/${body.runId.slice(0, 8)}`).replace(/[^a-zA-Z0-9/_-]/g, "");
  const fetchImpl = options.fetchImpl ?? fetch;

  let result: { ok: boolean; status: string; pr_url?: string; error?: string } = {
    ok: true,
    status: `${body.action}_recorded`,
  };

  if (body.action === "create_pr") {
    const token = cleanEnv(env.GITHUB_TOKEN);
    if (!token) {
      result = { ok: true, status: "queued_no_github_token" };
    } else {
      result = await createAuditPrOnGithub({
        owner,
        repo,
        token,
        branch,
        runId: body.runId,
        productId: body.productId,
        diffSummary: body.diffSummary || "",
        fetchImpl,
      });
    }
  }

  // WORM audit log in shared D1 (best-effort, non-blocking)
  if (env.AUTH_DB?.prepare) {
    await env.AUTH_DB.prepare(
      "INSERT INTO worm_audit_log (id, tenant_id, action, payload_hash, created_at) VALUES (?, ?, ?, ?, ?)"
    )
      .bind(
        crypto.randomUUID(),
        "shapelab-root",
        `cortex.bridge.${body.action}:${body.productId}`,
        `${body.runId.slice(0, 8)}_${result.status}`,
        nowIso
      )
      .run()
      .catch(() => null);
  }

  return Response.json(result, { status: result.ok ? 200 : 502 });
}
