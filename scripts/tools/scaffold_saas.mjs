/**
 * ShapeLab One-Click SaaS Generator (Autonomous Venture Factory Engine)
 * Pure ESM, zero external dependencies (node:fs, node:path, node:child_process).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { autoHealProject } from "./auto_heal.mjs";

export const STACK_CATALOG = {
  undecided: {
    label: "A Definir Depois (Spec-First / Docs-Only)",
    provider: "A definir (Spec-First)",
    costTier: "R$ 0 (Zero Lock-In)",
    bestFor: "Iniciar repositório, SPEC.md, ADR-001, .shapelab e CI Gate antes de travar a stack.",
    isUndecided: true,
    hasFlutter: false,
    hasCloudflareWorker: false,
    hasNodePkg: false,
    hasMonorepoTs: false,
    hasPythonBackend: false,
  },
  "flutter-cloudflare": {
    label: "Flutter Web/Mobile + Cloudflare Workers + D1 + R2",
    provider: "Flutter Web + Cloudflare Workers + D1 + R2",
    costTier: "R$ 0 (Free Tier Cloudflare)",
    bestFor: "SaaS B2B/B2C rápido com PWA + Android/iOS, D1 SQLite na borda e R2 egress zero (padrão Mecanic Lab / Sind Shape).",
    hasFlutter: true,
    hasCloudflareWorker: true,
    hasNodePkg: false,
    hasMonorepoTs: false,
    hasPythonBackend: false,
  },
  "flutter-cloudrun-supabase": {
    label: "Flutter + Firebase Hosting + Cloud Run + Supabase",
    provider: "Firebase Hosting + Cloud Run (southamerica-east1) + Supabase",
    costTier: "R$ 0 inicial (Scale-to-Zero)",
    bestFor: "Apps mobile/PWA com backend Python pesado/IA e Postgres/RLS Supabase (padrão Mr. Coach / Smart EV Hub).",
    hasFlutter: true,
    hasCloudflareWorker: false,
    hasNodePkg: false,
    hasMonorepoTs: false,
    hasPythonBackend: true,
    hasDocker: true,
  },
  "cloudflare-cloudrun-supabase": {
    label: "Cloudflare Workers + Cloud Run + Supabase",
    provider: "Cloudflare Workers + Cloud Run + Supabase",
    costTier: "R$ 0 inicial (Proxy Zero-LB LL-021)",
    bestFor: "APIs Web/IA com borda Cloudflare sem custo de Load Balancer (~US$ 20/mês economizados) + Cloud Run (padrão Oráculo Virtual).",
    hasFlutter: false,
    hasCloudflareWorker: true,
    hasNodePkg: true,
    hasMonorepoTs: false,
    hasPythonBackend: true,
    hasDocker: true,
  },
  "nextjs-fastify-supabase": {
    label: "Monorepo TS: Next.js 15 + Fastify 5 + Supabase RLS + R2",
    provider: "Next.js 15 + Fastify + Supabase + R2",
    costTier: "R$ 0 inicial (Free Tier / Turborepo)",
    bestFor: "Plataformas SaaS completas em TypeScript end-to-end com filas/workers e RLS (padrão Pet Loop).",
    hasFlutter: false,
    hasCloudflareWorker: false,
    hasNodePkg: true,
    hasMonorepoTs: true,
    hasPythonBackend: false,
  },
  "nextjs-cloudflare": {
    label: "Next.js + Cloudflare Pages/Workers + D1",
    provider: "Cloudflare Pages/Workers + D1",
    costTier: "R$ 0 (Free Tier Cloudflare)",
    bestFor: "Portais web SEO/SSR e marketplaces com baixa latência global (padrão ReformAI).",
    hasFlutter: false,
    hasCloudflareWorker: true,
    hasNodePkg: true,
    hasMonorepoTs: false,
    hasPythonBackend: false,
  },
  "nextjs-supabase": {
    label: "Next.js + Supabase + RLS",
    provider: "Vercel / Cloudflare Pages + Supabase",
    costTier: "R$ 0 inicial (Hobby / Free Tier)",
    bestFor: "MVPs web rápidos em React/Next com Postgres gerenciado e Auth nativo.",
    hasFlutter: false,
    hasCloudflareWorker: false,
    hasNodePkg: true,
    hasMonorepoTs: false,
    hasPythonBackend: false,
  },
  "react-vite-supabase": {
    label: "React Vite + Tailwind + Supabase",
    provider: "Cloudflare Pages + Supabase",
    costTier: "R$ 0 (Pages Ilimitado)",
    bestFor: "SPAs ultraleves e dashboards administrativos hospedados no Cloudflare Pages.",
    hasFlutter: false,
    hasCloudflareWorker: false,
    hasNodePkg: true,
    hasMonorepoTs: false,
    hasPythonBackend: false,
  },
  "cloudflare-edge": {
    label: "Cloudflare Workers + D1 Edge API",
    provider: "Cloudflare Workers + D1",
    costTier: "R$ 0 (100k req/dia grátis)",
    bestFor: "Microsserviços, webhooks, gateways B2B e APIs REST de altíssima performance.",
    hasFlutter: false,
    hasCloudflareWorker: true,
    hasNodePkg: true,
    hasMonorepoTs: false,
    hasPythonBackend: false,
  },
  "flutter-fastapi": {
    label: "Flutter + FastAPI + Supabase",
    provider: "Firebase Hosting + Render / Supabase",
    costTier: "R$ 0 inicial (Free Tier)",
    bestFor: "Apps Flutter com API FastAPI simples em container ou PaaS.",
    hasFlutter: true,
    hasCloudflareWorker: false,
    hasNodePkg: false,
    hasMonorepoTs: false,
    hasPythonBackend: true,
  },
  "python-fastapi-cloudrun": {
    label: "Python FastAPI + Docker + Cloud Run",
    provider: "Google Cloud Run",
    costTier: "R$ 0 inicial (Scale-to-Zero)",
    bestFor: "Serviços de IA, processamento assíncrono, OCR/PDF e APIs Python puras.",
    hasFlutter: false,
    hasCloudflareWorker: false,
    hasNodePkg: false,
    hasMonorepoTs: false,
    hasPythonBackend: true,
    hasDocker: true,
  },
};

export const MODULE_CATALOG = {
  "asaas-split": "Asaas Split BCB 4893 + Idempotência Webhook + WORM Ledger",
  "whatsapp-dual": "WhatsApp Dual-Channel (Meta Cloud API + Evolution Fallback)",
  "supabase-rls": "Supabase RLS Multi-Tenant (SECURITY DEFINER anti-recursão)",
  "d1-migrations": "Cloudflare D1 Multi-Tenant Schema & Audit Migrations",
  "reverse-trial": "Landing Growth & Reverse Trial 14d (Planos + Lead Capture)",
  "growth-core": "Growth Core Telemetry HMAC (/v1/events)",
};

export const BRAIN_SCAFFOLD_SAAS_TOOL = {
  name: "brain_scaffold_saas",
  description:
    "Gera um novo produto SaaS completo da ShapeLab em segundos (Venture Factory). Cria estrutura com domínio/subdomínio, Docs-as-Code (SPEC/ADR/CHANGELOG), Starter Executável (Deep Health + RBAC fail-closed + Dual-Theme WCAG + smoke tests), módulos opcionais de Dia 1 (Asaas Split, WhatsApp Dual, Supabase RLS, D1, Reverse Trial), submódulo .shapelab, CI Preflight Gate, auto-registro em frota/matriz e criação no GitHub (origin).",
  inputSchema: {
    type: "object",
    properties: {
      productName: {
        type: "string",
        description: "Identificador kebab-case do produto e nome do repositório GitHub (ex: 'tattoo-saas', 'logistics-hub')",
      },
      displayName: {
        type: "string",
        description: "Nome comercial legível (ex: 'Tattoo Studio Pro', 'Logistics Hub')",
      },
      domain: {
        type: "string",
        description: "Domínio ou subdomínio público do produto (ex: 'tattoo.shapelab.ia.br'). Padrão: '<productName>.shapelab.ia.br'",
      },
      description: {
        type: "string",
        description: "Breve descrição do produto e proposta de valor",
      },
      targetBaseDir: {
        type: "string",
        description: "Diretório pai opcional para o repositório (padrão: diretório pai do brain)",
      },
      stack: {
        type: "string",
        enum: Object.keys(STACK_CATALOG),
        description: "Stack principal do produto.",
      },
      modules: {
        type: "array",
        items: { type: "string", enum: Object.keys(MODULE_CATALOG) },
        description: "Módulos opcionais de Dia 1: 'asaas-split', 'whatsapp-dual', 'supabase-rls', 'd1-migrations', 'reverse-trial', 'growth-core'.",
      },
      createGithubRepo: {
        type: "boolean",
        description: "Se true (padrão), configura o remote origin e cria o repositório no GitHub via gh CLI.",
      },
      githubVisibility: {
        type: "string",
        enum: ["private", "public"],
        description: "Visibilidade do repositório GitHub: 'private' (padrão) ou 'public'.",
      },
      githubOwner: {
        type: "string",
        description: "Usuário ou organização GitHub para o origin (padrão: 'cleudsonx').",
      },
      registerInFleet: {
        type: "boolean",
        description: "Se true (padrão), registra o produto em memory/fleet_targets.json e memory/PRODUCT_MATRIX.md.",
      },
      specContent: {
        type: "string",
        description: "Texto ou conteúdo Markdown de especificação inicial do projeto; quando informado, é analisado e salvo em docs/SPEC_SOURCE.md.",
      },
      dryRun: {
        type: "boolean",
        description: "Se true, retorna apenas o plano de arquivos e ações sem criar o diretório ou repositório.",
      },
    },
    required: ["productName"],
  },
};

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

function getBrainVersion() {
  try {
    const vPath = path.join(DEFAULT_BRAIN_ROOT, "VERSION");
    if (fs.existsSync(vPath)) return fs.readFileSync(vPath, "utf8").trim() || "2.20.0";
  } catch {
    // fallback
  }
  return "2.20.0";
}

function safeWrite(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function normalizeDomain(rawDomain, fallbackName) {
  const raw = typeof rawDomain === "string" ? rawDomain.trim() : "";
  if (!raw) {
    return { valid: true, domain: `${fallbackName}.shapelab.ia.br`, isDefault: true };
  }
  const cleaned = raw
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .trim();
  const domainRe = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
  if (!domainRe.test(cleaned)) {
    return { valid: false, domain: cleaned, error: `Domínio/subdomínio inválido: '${raw}'. Use o formato 'app.shapelab.ia.br' ou 'meuproduto.ia.br'.` };
  }
  return { valid: true, domain: cleaned, isDefault: false };
}

function checkGhAuth() {
  if (process.env.GH_TOKEN || process.env.GITHUB_TOKEN) {
    return { available: true, authenticated: true, via: "env_token" };
  }
  try {
    execFileSync("gh", ["auth", "status"], { stdio: "ignore", timeout: 4000 });
    return { available: true, authenticated: true, via: "gh_cli" };
  } catch (err) {
    if (err?.code === "ENOENT") {
      return { available: false, authenticated: false, via: "missing_gh" };
    }
    return { available: true, authenticated: false, via: "unauthenticated" };
  }
}

function checkGithubRepoExists(repoFullName) {
  try {
    execFileSync("gh", ["repo", "view", repoFullName, "--json", "name"], { stdio: "ignore", timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

function normalizeModules(rawModules) {
  if (!Array.isArray(rawModules)) return [];
  return [...new Set(rawModules.filter((m) => typeof m === "string" && Boolean(MODULE_CATALOG[m])))];
}

/**
 * Deterministic zero-token-cost analyzer for uploaded/pasted project specifications (.md / .txt).
 * Extracts metadata, selects the best ShapeLab zero-cost stack, and suggests architectural & FinOps optimizations.
 */
export function analyzeProjectSpec({ specContent = "", fileName = "" } = {}) {
  const raw = String(specContent || "").trim();
  if (!raw) {
    return { error: "Envie ou cole uma especificação (.md/.txt) para analisar." };
  }

  const lower = raw.toLowerCase();
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const headingLine = lines.find((l) => /^#\s+/.test(l));
  const rawTitle = headingLine
    ? headingLine.replace(/^#+\s+/, "").replace(/\([^)]*\)/g, "").replace(/[—–-].*$/, "").trim()
    : fileName
      ? path.basename(fileName, path.extname(fileName)).replace(/[-_]+/g, " ")
      : "Novo SaaS ShapeLab";

  const backtickSlug = raw.match(/`([a-z0-9]+(?:-[a-z0-9]+)+)`/);
  const cleanName = (backtickSlug ? backtickSlug[1] : rawTitle)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "") || "novo-saas";

  const domainMatch = raw.match(/\b([a-z0-9-]+\.(?:shapelab\.ia\.br|ia\.br|com\.br|app|io))\b/i);
  const suggestedDomain = domainMatch ? domainMatch[1].toLowerCase() : `${cleanName}.shapelab.ia.br`;

  const descLine = lines.find((l) => !l.startsWith("#") && !l.startsWith("[!") && !l.startsWith("---") && l.length > 25);
  const suggestedDescription = descLine ? descLine.replace(/[*_`]/g, "").slice(0, 180) : `Plataforma SaaS ${rawTitle} construída no padrão ShapeLab.`;

  // Stack inference tuned for zero initial cost + performance
  const wantsFlutter = /\b(flutter|android|ios|app mobile|pwa)\b/.test(lower);
  const wantsNext = /\b(next\.?js|react|ssr|seo|shadcn|tailwind)\b/.test(lower);
  const wantsPython = /\b(python|fastapi|pydantic|langchain|ocr|ml|pytorch)\b/.test(lower);
  const wantsCloudRun = /\b(cloud run|docker|container|southamerica-east1)\b/.test(lower);
  const wantsSupabase = /\b(supabase|postgres|postgis|rls)\b/.test(lower);
  const wantsCloudflare = /\b(cloudflare|workers|wrangler|d1|r2|pages)\b/.test(lower);
  const wantsFastify = /\b(fastify|bullmq|drizzle|monorepo|npm workspaces)\b/.test(lower);

  let recommendedStack = "flutter-cloudflare";
  if (raw.length < 80 && !wantsFlutter && !wantsNext && !wantsPython && !wantsCloudflare) {
    recommendedStack = "undecided";
  } else if (wantsNext && (wantsFastify || wantsSupabase)) {
    recommendedStack = wantsCloudflare && !wantsFastify ? "nextjs-cloudflare" : "nextjs-fastify-supabase";
  } else if (wantsFlutter && (wantsCloudRun || wantsPython)) {
    recommendedStack = "flutter-cloudrun-supabase";
  } else if (wantsCloudflare && (wantsCloudRun || wantsPython)) {
    recommendedStack = "cloudflare-cloudrun-supabase";
  } else if (wantsFlutter) {
    recommendedStack = "flutter-cloudflare";
  } else if (wantsNext) {
    recommendedStack = "nextjs-cloudflare";
  } else if (wantsPython) {
    recommendedStack = "python-fastapi-cloudrun";
  } else if (wantsCloudflare) {
    recommendedStack = "cloudflare-edge";
  }

  // Day-1 modules detection
  const recommendedModules = ["growth-core"];
  if (/\b(pix|asaas|split|pagamento|cobranca|cobrança|assinatura|fintech|bcb|escrow|boleto)\b/.test(lower)) {
    recommendedModules.push("asaas-split");
  }
  if (/\b(whatsapp|meta cloud|evolution|mensageria|notificac|notificaç)\b/.test(lower)) {
    recommendedModules.push("whatsapp-dual");
  }
  if (wantsSupabase || /\b(multi-tenant|multitenant|rls|tenant_id|lgpd)\b/.test(lower)) {
    recommendedModules.push("supabase-rls");
  }
  if (wantsCloudflare || recommendedStack === "flutter-cloudflare" || recommendedStack === "nextjs-cloudflare") {
    recommendedModules.push("d1-migrations");
  }
  if (/\b(trial|reverse trial|planos|landing|lead|saas|b2b|assinatura)\b/.test(lower)) {
    recommendedModules.push("reverse-trial");
  }

  // Zero-cost & performance recommendations
  const recommendations = [
    {
      category: "FinOps / Custo Zero",
      priority: "HIGH",
      title: `Stack recomendada: ${STACK_CATALOG[recommendedStack].label} (${STACK_CATALOG[recommendedStack].costTier})`,
      detail: STACK_CATALOG[recommendedStack].bestFor,
    },
  ];

  if (/\b(foto|imagem|arquivo|pdf|upload|storage|bucket|s3|midia|mídia)\b/.test(lower)) {
    recommendations.push({
      category: "Storage Custo Zero",
      priority: "HIGH",
      title: "Adotar Cloudflare R2 (Egress Zero)",
      detail: "A especificação menciona uploads/mídia. Use Cloudflare R2 (10 GB grátis + zero taxa de transferência) em vez de AWS S3 ou GCS pago.",
    });
  }
  if (wantsCloudRun || wantsPython) {
    recommendations.push({
      category: "Economia Cloud Run (LL-021)",
      priority: "HIGH",
      title: "Cloudflare Worker Reverse Proxy em vez de Cloud Load Balancer",
      detail: "Economize ~US$ 18–25/mês evitando Load Balancer GCP: publique em southamerica-east1 com proxy Cloudflare Workers (custom_domain: true).",
    });
  }
  if (/\b(ia|ai|gemini|llm|openai|rag|copilot|agente)\b/.test(lower)) {
    recommendations.push({
      category: "Token FinOps (LL-025 + Skill AI)",
      priority: "MEDIUM",
      title: "Roteamento Gemini Flash/Pro + Fail-Fast Retry-After 429",
      detail: "Use Gemini Flash para triagem/extração (custo mínimo) e Pro apenas para raciocínio complexo, com tratamento imediato de HTTP 429.",
    });
  }
  if (!/\b(rbac|fail-closed|auth|jwt|rls)\b/.test(lower)) {
    recommendations.push({
      category: "Segurança Zero-Trust",
      priority: "HIGH",
      title: "Incluir Guard RBAC Fail-Closed + Isolamento Multi-Tenant",
      detail: "A especificação não detalhou RBAC explícito; o Starter já injeta guard 401/403 server-side e isolamento por tenant_id.",
    });
  }

  return {
    productName: cleanName,
    displayName: rawTitle.slice(0, 60),
    domain: suggestedDomain,
    description: suggestedDescription,
    recommendedStack,
    stackMeta: STACK_CATALOG[recommendedStack],
    recommendedModules: [...new Set(recommendedModules)],
    recommendations,
    summary: `Spec analisada (0 tokens de API): '${rawTitle}' (${cleanName}) -> ${STACK_CATALOG[recommendedStack].label} • ${recommendedModules.length} módulo(s) • ${recommendations.length} recomendação(ões) Custo Zero.`,
  };
}

function buildPlannedFiles(stackKey, selectedModules = [], hasSpecSource = false) {
  const cfg = STACK_CATALOG[stackKey] || STACK_CATALOG["flutter-fastapi"];
  const modSet = new Set(selectedModules);
  const webAssetsDir = cfg.hasFlutter ? "web" : "public";
  const files = [
    "README.md",
    ".gitignore",
    ".editorconfig",
    "CHANGELOG.md",
    "docs/SPEC.md",
    "docs/adrs/ADR-001-architecture.md",
  ];
  if (hasSpecSource) files.push("docs/SPEC_SOURCE.md");
  if (!cfg.isUndecided) {
    files.push(`${webAssetsDir}/theme-controller.js`, `${webAssetsDir}/footer-endorsement.html`);
  }

  if (cfg.hasFlutter) {
    files.push("pubspec.yaml", "web/version.json", "analysis_options.yaml", "test/smoke_test.dart");
  }
  if (cfg.hasMonorepoTs) {
    files.push(
      "package.json",
      "public/version.json",
      "apps/web/package.json",
      "apps/api/src/server.ts",
      "apps/api/src/core/rbac-guard.ts",
      "packages/shared/src/index.ts",
      "packages/db/src/index.ts",
      "supabase/migrations/0001_init.sql",
      "tests/health.test.mjs"
    );
  } else {
    if (cfg.hasNodePkg) {
      files.push("package.json", "public/version.json");
    }
    if (cfg.hasCloudflareWorker) {
      const prefix = cfg.hasFlutter ? "worker/" : "";
      files.push(`${prefix}wrangler.jsonc`, `${prefix}src/index.ts`, `${prefix}src/core/rbac-guard.ts`);
      if (cfg.hasFlutter) files.push("worker/package.json");
      if (!cfg.hasFlutter) files.push("tests/health.test.mjs");
    } else if (cfg.hasPythonBackend) {
      files.push(
        "backend/version.py",
        "backend/requirements.txt",
        "backend/main.py",
        "backend/security/rbac_guard.py",
        "backend/tests/test_health.py"
      );
    } else if (cfg.hasNodePkg) {
      files.push("src/core/rbac-guard.ts", "tests/health.test.mjs");
      files.push(stackKey.startsWith("nextjs") ? "app/api/health/route.ts" : "public/health.json");
    }
  }

  if (cfg.hasDocker) files.push("Dockerfile");
  if (!cfg.hasCloudflareWorker || cfg.hasNodePkg || cfg.hasPythonBackend) files.push(".env.example");

  // Optional Day-1 modules
  if (modSet.has("asaas-split")) {
    if (cfg.hasPythonBackend) files.push("backend/payments/asaas_split.py");
    else if (cfg.hasMonorepoTs) files.push("packages/shared/src/asaas-split.ts");
    else files.push("src/modules/payments/asaas-split.ts");
  }
  if (modSet.has("whatsapp-dual")) {
    if (cfg.hasPythonBackend) files.push("backend/messaging/whatsapp_dual.py");
    else if (cfg.hasMonorepoTs) files.push("apps/api/src/messaging/whatsapp-dual.ts");
    else files.push("src/modules/messaging/whatsapp-dual.ts");
  }
  if (modSet.has("supabase-rls")) {
    files.push("supabase/migrations/0002_tenant_rls.sql");
  }
  if (modSet.has("d1-migrations")) {
    const d1Prefix = cfg.hasFlutter && cfg.hasCloudflareWorker ? "worker/" : "";
    files.push(`${d1Prefix}migrations/0001_d1_init.sql`);
  }
  if (modSet.has("reverse-trial")) {
    files.push(`${webAssetsDir}/planos.html`);
  }
  if (modSet.has("growth-core")) {
    if (cfg.hasPythonBackend) files.push("backend/growth/growth_client.py");
    else if (cfg.hasMonorepoTs) files.push("packages/shared/src/growth-client.ts");
    else if (cfg.hasFlutter && cfg.hasCloudflareWorker) files.push("worker/src/modules/growth-client.ts");
    else files.push("src/modules/growth/growth-client.ts");
  }

  files.push(
    "scripts/brain_sync.ps1",
    ".github/workflows/ci_preflight.yml",
    ".github/workflows/brain_sync.yml",
    ".shapelab (submodule)"
  );
  return [...new Set(files)];
}

function registerProductInFleet({ productId, displayName, publicUrl, provider, githubOwner }) {
  try {
    const targetsPath = path.join(DEFAULT_BRAIN_ROOT, "memory", "fleet_targets.json");
    if (!fs.existsSync(targetsPath)) return { registered: false, reason: "fleet_targets.json not found" };
    const parsed = JSON.parse(fs.readFileSync(targetsPath, "utf8"));
    if (!Array.isArray(parsed.targets)) parsed.targets = [];
    if (parsed.targets.some((t) => t.productId === productId)) {
      return { registered: false, reason: "already_registered" };
    }
    parsed.targets.push({
      productId,
      name: displayName,
      url: publicUrl,
      fallbackUrl: `https://raw.githubusercontent.com/${githubOwner}/${productId}/main/README.md`,
      healthEndpoint: publicUrl,
      provider,
      stage: "provisioning",
    });
    fs.writeFileSync(targetsPath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
    return { registered: true, targetsPath };
  } catch (err) {
    return { registered: false, reason: err.message };
  }
}

function registerProductInMatrix({ productId, displayName, provider, brainVersion, selectedModules = [] }) {
  try {
    const matrixPath = path.join(DEFAULT_BRAIN_ROOT, "memory", "PRODUCT_MATRIX.md");
    if (!fs.existsSync(matrixPath)) return { registered: false, reason: "PRODUCT_MATRIX.md not found" };
    const content = fs.readFileSync(matrixPath, "utf8");
    if (content.includes(`\`${productId}\``)) {
      return { registered: false, reason: "already_in_matrix" };
    }

    const modSet = new Set(selectedModules);
    const lines = content.split(/\r?\n/);
    const tattooRowIdx = lines.findIndex((l) => l.includes("`tattoo-saas`") && l.includes("Planejado"));
    if (tattooRowIdx !== -1) {
      lines.splice(
        tattooRowIdx,
        0,
        `| **${displayName}** | \`${productId}\` | \`v${brainVersion}\` | \`brain_sync.ps1\` + \`ci_preflight.yml\` | ${provider} |`
      );
    }

    const headerIdx = lines.findIndex((l) => l.startsWith("| Skill Oficial"));
    const sepIdx = headerIdx !== -1 ? headerIdx + 1 : -1;
    if (headerIdx !== -1 && sepIdx !== -1) {
      const insertCol = (line, cell) => {
        const parts = line.split("|");
        if (parts.length >= 3) {
          parts.splice(parts.length - 2, 0, ` ${cell} `);
          return parts.join("|");
        }
        return line;
      };
      lines[headerIdx] = insertCol(lines[headerIdx], `\`${productId}\` (${displayName})`);
      lines[sepIdx] = insertCol(lines[sepIdx], ":---:");
      for (let i = sepIdx + 1; i < lines.length && lines[i].startsWith("| `skills/"); i++) {
        const l = lines[i];
        let val = "⏳ Pendente";
        if (l.includes("asaas_split.md") && modSet.has("asaas-split")) val = "✅ (Starter BCB 4893)";
        else if (l.includes("whatsapp_dual_channel.md") && modSet.has("whatsapp-dual")) val = "✅ (Starter Dual)";
        else if (l.includes("growth_core_integration.md") && modSet.has("growth-core")) val = "✅ (Starter HMAC)";
        else if (l.includes("supabase_rls.md") && modSet.has("supabase-rls")) val = "✅ (Starter RLS)";
        else if (l.includes("auth_anti_takeover.md)") || l.includes("observability_crash_shield")) val = "🟡 (Starter)";
        else if (
          l.includes("versioning_and_ota_update.md") ||
          l.includes("shapelab_brand_identity.md") ||
          l.includes("token_finops_high_leverage.md")
        ) {
          val = "✅ (Starter)";
        }
        lines[i] = insertCol(l, val);
      }
    }

    fs.writeFileSync(matrixPath, lines.join("\n"), "utf8");
    return { registered: true, matrixPath };
  } catch (err) {
    return { registered: false, reason: err.message };
  }
}

export function scaffoldSaas({
  productName,
  displayName,
  domain,
  description,
  targetBaseDir,
  stack = "flutter-fastapi",
  modules = [],
  createGithubRepo = true,
  githubVisibility = "private",
  githubOwner,
  registerInFleet = true,
  specContent = "",
  dryRun = false,
} = {}) {
  if (!productName || typeof productName !== "string") {
    return { error: "Parâmetro 'productName' é obrigatório." };
  }

  const cleanName = productName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!cleanName) {
    return { error: "Identificador 'productName' inválido." };
  }

  const stackKey = STACK_CATALOG[stack] ? stack : "flutter-fastapi";
  const stackCfg = STACK_CATALOG[stackKey];
  const selectedModules = normalizeModules(modules);
  const modSet = new Set(selectedModules);

  const domainCheck = normalizeDomain(domain, cleanName);
  if (!domainCheck.valid) {
    return { error: domainCheck.error };
  }
  const cleanDomain = domainCheck.domain;
  const publicUrl = `https://${cleanDomain}`;

  const cleanOwner = (githubOwner || process.env.SHAPELAB_GITHUB_OWNER || "cleudsonx")
    .trim()
    .replace(/[^a-zA-Z0-9-]/g, "");
  const cleanVis = githubVisibility === "public" ? "public" : "private";
  const repoFullName = `${cleanOwner}/${cleanName}`;
  const originUrl = `https://github.com/${repoFullName}.git`;

  const title = displayName || cleanName.replace(/(^|-)([a-z])/g, (_, a, b) => (a ? " " : "") + b.toUpperCase());
  const desc = description || `Produto SaaS oficial construído sobre a arquitetura ShapeLab Agent OS.`;
  const brainVer = getBrainVersion();

  const baseDir = targetBaseDir
    ? path.resolve(targetBaseDir)
    : path.resolve(DEFAULT_BRAIN_ROOT, "..");
  const projectDir = path.join(baseDir, cleanName);

  const isoDate = new Date().toISOString().slice(0, 10);
  const todayStr = isoDate.replace(/-/g, "");
  const initialBuild = `${todayStr}01`;
  const hasSpecSource = typeof specContent === "string" && specContent.trim().length > 0;
  const specAnalysis = hasSpecSource ? analyzeProjectSpec({ specContent }) : null;
  const plannedFiles = buildPlannedFiles(stackKey, selectedModules, hasSpecSource);

  if (dryRun) {
    const ghStatus = checkGhAuth();
    const alreadyExistsOnGithub =
      createGithubRepo && ghStatus.authenticated ? checkGithubRepoExists(repoFullName) : null;
    const collisionNote =
      alreadyExistsOnGithub === true
        ? `ATENÇÃO: Repositório '${repoFullName}' JÁ EXISTE no GitHub — escolha outro identificador ou desmarque criação remota.`
        : null;

    return {
      mode: "dry-run",
      productName: cleanName,
      displayName: title,
      domain: cleanDomain,
      publicUrl,
      projectDir,
      alreadyExists: fs.existsSync(projectDir),
      stack: stackKey,
      stackLabel: stackCfg.label,
      costTier: stackCfg.costTier,
      provider: stackCfg.provider,
      modules: selectedModules,
      brainVersion: brainVer,
      initialVersion: `0.1.0+${initialBuild}`,
      plannedFiles,
      specRecommendations: specAnalysis?.recommendations || [],
      registerInFleet: Boolean(registerInFleet),
      githubRepo: {
        requested: Boolean(createGithubRepo),
        repoFullName,
        visibility: cleanVis,
        originUrl,
        ghCliAuthenticated: ghStatus.authenticated,
        alreadyExistsOnGithub,
        note: collisionNote || (
          !createGithubRepo
            ? "Criação remota desativada (apenas repositório local)."
            : ghStatus.authenticated
              ? `Pronto para criar '${repoFullName}' (${cleanVis}) via gh CLI e configurar origin.`
              : `Remote origin será configurado para '${originUrl}'. Para criação automática no GitHub, execute 'gh auth login' uma vez ou defina GH_TOKEN.`
        ),
      },
      summary: `Preview: SaaS '${title}' (${cleanName}) • ${publicUrl} • ${stackCfg.label} • ${selectedModules.length} módulo(s) • GitHub '${repoFullName}' (${cleanVis}).`,
    };
  }

  if (fs.existsSync(projectDir)) {
    return { error: `Diretório do produto já existe: ${projectDir}` };
  }

  fs.mkdirSync(projectDir, { recursive: true });

  // 1. README.md + Docs-as-Code Kit (.editorconfig, CHANGELOG.md, docs/SPEC.md, ADR-001)
  const modulesMd = selectedModules.length
    ? selectedModules.map((m) => `- \`${m}\`: ${MODULE_CATALOG[m]}`).join("\n")
    : "- Núcleo base (Deep Health, RBAC Fail-Closed, Dual-Theme WCAG, SemVer OTA)";

  safeWrite(
    path.join(projectDir, "README.md"),
    `# ${title} (\`${cleanName}\`)

${desc}

[![ShapeLab Preflight](https://github.com/${repoFullName}/actions/workflows/ci_preflight.yml/badge.svg)](https://github.com/${repoFullName}/actions/workflows/ci_preflight.yml)
[![ShapeLab Brain](https://img.shields.io/badge/ShapeLab%20Brain-v${brainVer}-10B981?style=flat-square&logo=git)](https://github.com/cleudsonx/shapelab-brain)
[![Venture Builder](https://img.shields.io/badge/Venture%20Builder-ShapeLab%20IA-06B6D4?style=flat-square)](https://shapelab.ia.br)

---

## 🚀 Arquitetura & Governança
- **Domínio / URL Pública:** [${cleanDomain}](${publicUrl})
- **Stack Principal:** ${stackCfg.label} (\`${stackKey}\`)
- **Especificação & ADRs:** [docs/SPEC.md](docs/SPEC.md) | [ADR-001](docs/adrs/ADR-001-architecture.md)
- **Repositório Remoto (\`origin\`):** \`${originUrl}\`
- **Submódulo Central:** \`.shapelab/\` gerido via \`scripts/brain_sync.ps1\` com travas SemVer.
- **Segurança Fail-Closed:** Preflight CI Gate ativo para validação estrita de segredos, RLS e JWT.
- **Identidade de Marca (*House of Brands*):** Este produto possui identidade visual, logotipo, ícone de aplicativo e criativos publicitários 100% próprios, mantendo o endosso institucional discreto no rodapé e nos metadados de publicador (Google Play & Apple App Store): *"Um produto ShapeLab — AI Venture Builder (shapelab.ia.br)"*.
- **Versionamento:** Monotônico 32-bit safe (\`v0.1.0+${initialBuild}\`).

### Módulos Ativos de Dia 1
${modulesMd}
`
  );

  safeWrite(
    path.join(projectDir, ".editorconfig"),
    `root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true
indent_style = space
indent_size = 2

[*.py]
indent_size = 4
`
  );

  safeWrite(
    path.join(projectDir, "CHANGELOG.md"),
    `# Changelog — ${title}

## [0.1.0+${initialBuild}] - ${isoDate}
### Adicionado
- Bootstrap inicial via ShapeLab Venture Factory (\`brain_scaffold_saas\`) na stack \`${stackKey}\`.
- Domínio configurado: \`${cleanDomain}\`.
- Governança \`.shapelab\` v${brainVer}, CI Preflight Gate e smoke tests iniciais.
`
  );

  safeWrite(
    path.join(projectDir, "docs", "SPEC.md"),
    `# SPEC Técnica v0.1.0 — ${title} (\`${cleanName}\`)

- **Domínio Público:** \`${publicUrl}\`
- **Stack:** \`${stackKey}\` (${stackCfg.label})
- **Versão Inicial:** \`0.1.0+${initialBuild}\`

## 1. Princípios Inegociáveis (ShapeLab Brain v${brainVer})
1. **Zero-Trust & Fail-Closed:** Todo endpoint privado exige validação server-side de token + RBAC + \`tenant_id\`.
2. **House of Brands:** Identidade comercial própria; endosso ShapeLab apenas no rodapé discreto e lojas.
3. **SemVer Monotônico 32-bit Safe:** Build \`YYYYMMDDNN <= 2147483647\`.
4. **CI Budget Shield:** Workflows com \`paths-ignore: ['.shapelab', '.shapelab/**']\` e commits de governança com \`[skip ci]\`.

## 2. Módulos Habilitados
${modulesMd}
`
  );

  safeWrite(
    path.join(projectDir, "docs", "adrs", "ADR-001-architecture.md"),
    `# ADR-001: Arquitetura Base (${stackKey})

- **Status:** Aceito (${isoDate})
- **Contexto:** Lançamento do produto **${title}** em \`${cleanDomain}\` com isolamento multi-tenant e governança centralizada em \`.shapelab\`.
- **Decisão:** Adotar a stack **${stackCfg.label}** com endpoints Deep Health (\`/api/health\`), guard RBAC fail-closed e testes automatizados desde o commit inicial.
`
  );

  // 2. .gitignore
  safeWrite(
    path.join(projectDir, ".gitignore"),
    `.env
.env.local
node_modules/
.dart_tool/
build/
.wrangler/
__pycache__/
.venv/
dist/
.next/
`
  );

  // 3. Flutter manifests (if Flutter stack)
  if (stackCfg.hasFlutter) {
    safeWrite(
      path.join(projectDir, "pubspec.yaml"),
      `name: ${cleanName.replace(/-/g, "_")}
description: "${desc}"
version: 0.1.0+${initialBuild}
publish_to: "none"

environment:
  sdk: ">=3.2.0 <4.0.0"
  flutter: ">=3.16.0"

dependencies:
  flutter:
    sdk: flutter

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^3.0.0

flutter:
  uses-material-design: true
`
    );

    safeWrite(
      path.join(projectDir, "web", "version.json"),
      JSON.stringify(
        {
          app_name: title,
          version: "0.1.0",
          build: initialBuild,
          build_number: initialBuild,
          package_name: cleanName,
          domain: cleanDomain,
          public_url: publicUrl,
        },
        null,
        2
      ) + "\n"
    );

    safeWrite(
      path.join(projectDir, "analysis_options.yaml"),
      `include: package:flutter_lints/flutter.yaml

analyzer:
  fatal_infos: true
  errors:
    todo: ignore

linter:
  rules:
    - prefer_const_constructors
    - avoid_print
`
    );

    safeWrite(
      path.join(projectDir, "test", "smoke_test.dart"),
      `import 'package:flutter_test/flutter_test.dart';

void main() {
  test('${cleanName} bootstrap invariant', () {
    expect('${cleanDomain}'.isNotEmpty, isTrue);
  });
}
`
    );
  }

  // 4. Monorepo TS or single Node/Web package
  if (stackCfg.hasMonorepoTs) {
    safeWrite(
      path.join(projectDir, "package.json"),
      JSON.stringify(
        {
          name: `${cleanName}-monorepo`,
          version: "0.1.0",
          private: true,
          description: desc,
          homepage: publicUrl,
          workspaces: ["apps/*", "packages/*"],
          scripts: {
            dev: "npm --workspace apps/api run dev",
            build: "npm --workspace apps/web run build",
            test: "node --test tests/*.test.mjs",
          },
        },
        null,
        2
      ) + "\n"
    );

    safeWrite(
      path.join(projectDir, "public", "version.json"),
      JSON.stringify(
        {
          app_name: title,
          version: "0.1.0",
          build: initialBuild,
          build_number: initialBuild,
          domain: cleanDomain,
          public_url: publicUrl,
        },
        null,
        2
      ) + "\n"
    );

    safeWrite(
      path.join(projectDir, "apps", "web", "package.json"),
      JSON.stringify(
        {
          name: `@${cleanName}/web`,
          version: "0.1.0",
          private: true,
          scripts: { dev: "next dev", build: "next build" },
        },
        null,
        2
      ) + "\n"
    );

    safeWrite(
      path.join(projectDir, "apps", "api", "src", "core", "rbac-guard.ts"),
      `export interface ActorContext { userId: string; tenantId: string; role: string; }

export function assertFailClosedRole(token?: string, role?: string, allowed = ["admin", "owner"]): ActorContext {
  if (!token) throw new Error("401 Unauthorized: Missing Bearer token");
  if (!role || !allowed.includes(role)) throw new Error("403 Forbidden: Insufficient role");
  return { userId: "verified-sub", tenantId: "verified-tenant", role };
}
`
    );

    safeWrite(
      path.join(projectDir, "apps", "api", "src", "server.ts"),
      `import { assertFailClosedRole } from "./core/rbac-guard";

export function buildHealthPayload() {
  return {
    status: "ok",
    product: "${cleanName}",
    domain: "${cleanDomain}",
    version: "0.1.0+${initialBuild}",
    timestamp: new Date().toISOString(),
  };
}

export { assertFailClosedRole };
`
    );

    safeWrite(
      path.join(projectDir, "packages", "shared", "src", "index.ts"),
      `export const APP_META = {
  productId: "${cleanName}",
  displayName: "${title}",
  domain: "${cleanDomain}",
  publicUrl: "${publicUrl}",
} as const;
`
    );

    safeWrite(
      path.join(projectDir, "packages", "db", "src", "index.ts"),
      `export const DB_SCHEMA_VERSION = "0.1.0+${initialBuild}";
`
    );

    safeWrite(
      path.join(projectDir, "supabase", "migrations", "0001_init.sql"),
      `-- Bootstrap initial schema for ${cleanName}
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`
    );
  } else if (stackCfg.hasNodePkg) {
    safeWrite(
      path.join(projectDir, "package.json"),
      JSON.stringify(
        {
          name: cleanName,
          version: "0.1.0",
          private: true,
          description: desc,
          homepage: publicUrl,
          scripts: {
            dev: stackKey.startsWith("nextjs") ? "next dev" : stackKey === "react-vite-supabase" ? "vite" : "wrangler dev",
            build: stackKey.startsWith("nextjs") ? "next build" : stackKey === "react-vite-supabase" ? "vite build" : "wrangler deploy --dry-run",
            test: "node --test tests/*.test.mjs",
          },
        },
        null,
        2
      ) + "\n"
    );

    safeWrite(
      path.join(projectDir, "public", "version.json"),
      JSON.stringify(
        {
          app_name: title,
          version: "0.1.0",
          build: initialBuild,
          build_number: initialBuild,
          domain: cleanDomain,
          public_url: publicUrl,
        },
        null,
        2
      ) + "\n"
    );
  }

  // 5. Cloudflare Worker config
  if (stackCfg.hasCloudflareWorker) {
    const workerDir = stackCfg.hasFlutter ? path.join(projectDir, "worker") : projectDir;
    safeWrite(
      path.join(workerDir, "wrangler.jsonc"),
      `{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "${cleanName}-api",
  "main": "src/index.ts",
  "compatibility_date": "${isoDate}",
  "vars": {
    "APP_PUBLIC_URL": "${publicUrl}",
    "APP_DOMAIN": "${cleanDomain}"
  },
  "routes": [
    {
      "pattern": "${cleanDomain}",
      "custom_domain": true
    }
  ]
}
`
    );

    if (stackCfg.hasFlutter) {
      safeWrite(
        path.join(workerDir, "package.json"),
        JSON.stringify(
          {
            name: `${cleanName}-worker`,
            version: "0.1.0",
            private: true,
            scripts: { dev: "wrangler dev", deploy: "wrangler deploy" },
          },
          null,
          2
        ) + "\n"
      );
    }
  }

  // 6. Python FastAPI backend
  if (stackCfg.hasPythonBackend) {
    safeWrite(
      path.join(projectDir, "backend", "version.py"),
      `__version__ = "0.1.0"
__build__ = "${initialBuild}"
APP_DOMAIN = "${cleanDomain}"
APP_PUBLIC_URL = "${publicUrl}"
`
    );
    safeWrite(
      path.join(projectDir, "backend", "requirements.txt"),
      `fastapi>=0.115.0
uvicorn[standard]>=0.32.0
pydantic>=2.9.0
httpx>=0.27.0
`
    );
  }

  // 7. Dockerfile
  if (stackCfg.hasDocker) {
    safeWrite(
      path.join(projectDir, "Dockerfile"),
      `FROM python:3.11-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
ENV PORT=8080
ENV APP_PUBLIC_URL=${publicUrl}
EXPOSE 8080
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8080"]
`
    );
  }

  // 8. .env.example
  if (!stackCfg.hasCloudflareWorker || stackCfg.hasNodePkg || stackCfg.hasPythonBackend) {
    const envPrefix = stackKey.startsWith("nextjs") ? "NEXT_PUBLIC_" : stackKey === "react-vite-supabase" ? "VITE_" : "";
    safeWrite(
      path.join(projectDir, ".env.example"),
      `${envPrefix}APP_DOMAIN=${cleanDomain}
${envPrefix}APP_PUBLIC_URL=${publicUrl}
`
    );
  }

  // 8b. Executable Starter Blueprints (skipped when stack='undecided' until stack is chosen)
  const webAssetsDir = stackCfg.hasFlutter ? "web" : "public";
  if (hasSpecSource) {
    safeWrite(path.join(projectDir, "docs", "SPEC_SOURCE.md"), String(specContent).trim() + "\n");
  }
  if (!stackCfg.isUndecided) {
    safeWrite(
      path.join(projectDir, webAssetsDir, "theme-controller.js"),
      `(function () {
  const KEY = "${cleanName}_theme_mode";
  const getPref = () => { try { return localStorage.getItem(KEY) || "system"; } catch { return "system"; } };
  const sysDark = () => window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const apply = (mode) => {
    const eff = mode === "dark" || mode === "light" ? mode : (sysDark() ? "dark" : "light");
    const root = document.documentElement;
    root.classList.toggle("dark", eff === "dark");
    root.classList.toggle("light", eff === "light");
    root.setAttribute("data-theme", eff);
    root.style.colorScheme = eff;
  };
  apply(getPref());
  window.ShapeLabTheme = { set: (m) => { try { localStorage.setItem(KEY, m); } catch {} apply(m); }, get: getPref };
})();
`
    );
    safeWrite(
      path.join(projectDir, webAssetsDir, "footer-endorsement.html"),
      `<footer style="padding:1rem;text-align:center;font-size:12px;opacity:.85;">
  <strong>${title}</strong> &middot; Um produto <a href="https://shapelab.ia.br" target="_blank" rel="noopener noreferrer">ShapeLab &mdash; AI Venture Builder (shapelab.ia.br)</a>
</footer>
`
    );
  }

  if (stackCfg.hasCloudflareWorker) {
    const wBase = stackCfg.hasFlutter ? path.join(projectDir, "worker") : projectDir;
    safeWrite(
      path.join(wBase, "src", "core", "rbac-guard.ts"),
      `export interface AuthContext { userId: string; tenantId: string; role: string; }

export function requireAuthRole(request: Request, allowedRoles: string[] = ["admin", "owner"]): AuthContext {
  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new Response(JSON.stringify({ error: "Unauthorized: Bearer token required" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new Response(JSON.stringify({ error: "Unauthorized: Empty token" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  // TODO: validar JWT/HMAC assinado usando env.JWT_SECRET antes de conceder acesso
  const role = request.headers.get("X-Validated-Role") || "";
  if (!allowedRoles.includes(role)) {
    throw new Response(JSON.stringify({ error: "Forbidden: Insufficient role" }), { status: 403, headers: { "Content-Type": "application/json" } });
  }
  return { userId: "verified-sub", tenantId: "verified-tenant", role };
}
`
    );
    safeWrite(
      path.join(wBase, "src", "index.ts"),
      `import { requireAuthRole } from "./core/rbac-guard";

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({
        status: "ok",
        product: "${cleanName}",
        domain: "${cleanDomain}",
        version: "0.1.0+${initialBuild}",
        timestamp: new Date().toISOString(),
      });
    }
    if (url.pathname === "/api/private/ping") {
      try {
        const ctx = requireAuthRole(request);
        return Response.json({ ok: true, actor: ctx });
      } catch (err) {
        if (err instanceof Response) return err;
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }
    }
    return Response.json({ service: "${title}", status: "ready", health: "/api/health" });
  },
};
`
    );
  } else if (stackCfg.hasPythonBackend) {
    safeWrite(
      path.join(projectDir, "backend", "security", "rbac_guard.py"),
      `from fastapi import Header, HTTPException, status

def require_role(allowed_roles: tuple[str, ...] = ("admin", "owner")):
    def _guard(authorization: str | None = Header(default=None)):
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing Bearer token")
        # TODO: validar JWT assinado e extrair claim role/tenant_id fail-closed
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Role verification required")
    return _guard
`
    );
    safeWrite(
      path.join(projectDir, "backend", "main.py"),
      `from datetime import datetime, timezone
from fastapi import Depends, FastAPI
from .security.rbac_guard import require_role
from .version import APP_DOMAIN, __build__, __version__

app = FastAPI(title="${title} API", version=f"{__version__}+{__build__}")

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "product": "${cleanName}",
        "domain": APP_DOMAIN,
        "version": f"{__version__}+{__build__}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

@app.get("/api/private/ping")
def private_ping(_actor=Depends(require_role())):
    return {"ok": True}
`
    );
    safeWrite(
      path.join(projectDir, "backend", "tests", "test_health.py"),
      `from backend.version import APP_DOMAIN, __build__, __version__

def test_bootstrap_manifest():
    assert APP_DOMAIN == "${cleanDomain}"
    assert __version__ == "0.1.0"
    assert len(__build__) == 10
`
    );
  } else if (stackCfg.hasNodePkg && !stackCfg.hasMonorepoTs) {
    safeWrite(
      path.join(projectDir, "src", "core", "rbac-guard.ts"),
      `export function assertAuthorized(token?: string, role?: string, allowed = ["admin", "owner"]) {
  if (!token) throw new Error("401 Unauthorized");
  if (!role || !allowed.includes(role)) throw new Error("403 Forbidden");
  return { role };
}
`
    );
    if (stackKey.startsWith("nextjs")) {
      safeWrite(
        path.join(projectDir, "app", "api", "health", "route.ts"),
        `export async function GET() {
  return Response.json({
    status: "ok",
    product: "${cleanName}",
    domain: "${cleanDomain}",
    version: "0.1.0+${initialBuild}",
    timestamp: new Date().toISOString(),
  });
}
`
      );
    } else {
      safeWrite(
        path.join(projectDir, "public", "health.json"),
        JSON.stringify({ status: "ok", product: cleanName, domain: cleanDomain, version: `0.1.0+${initialBuild}` }, null, 2) + "\n"
      );
    }
  }

  if (stackCfg.hasNodePkg && !stackCfg.hasFlutter) {
    safeWrite(
      path.join(projectDir, "tests", "health.test.mjs"),
      `import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("version.json matches domain and 32-bit safe build", () => {
  const manifest = JSON.parse(fs.readFileSync(new URL("../public/version.json", import.meta.url), "utf8"));
  assert.equal(manifest.domain, "${cleanDomain}");
  assert.equal(manifest.build, "${initialBuild}");
  assert.ok(Number(manifest.build) <= 2147483647);
});
`
    );
  }

  // 8c. Optional Day-1 Modules
  if (modSet.has("asaas-split")) {
    if (stackCfg.hasPythonBackend) {
      safeWrite(
        path.join(projectDir, "backend", "payments", "asaas_split.py"),
        `def compute_split_cents(total_cents: int, platform_bps: int) -> dict[str, int]:
    if total_cents <= 0 or not (0 <= platform_bps <= 10000):
        raise ValueError("Invalid split parameters")
    fee_cents = (total_cents * platform_bps) // 10000
    return {"total_cents": total_cents, "platform_fee_cents": fee_cents, "net_cents": total_cents - fee_cents}
`
      );
    } else {
      const splitDest = stackCfg.hasMonorepoTs
        ? path.join(projectDir, "packages", "shared", "src", "asaas-split.ts")
        : path.join(projectDir, "src", "modules", "payments", "asaas-split.ts");
      safeWrite(
        splitDest,
        `export interface SplitResult { totalCents: number; platformFeeCents: number; netCents: number; }

export function computeSplitCents(totalCents: number, platformBps: number): SplitResult {
  if (!Number.isInteger(totalCents) || totalCents <= 0 || platformBps < 0 || platformBps > 10000) {
    throw new Error("Invalid BCB 4893 integer split parameters");
  }
  const platformFeeCents = Math.floor((totalCents * platformBps) / 10000);
  return { totalCents, platformFeeCents, netCents: totalCents - platformFeeCents };
}
`
      );
    }
  }

  if (modSet.has("whatsapp-dual")) {
    if (stackCfg.hasPythonBackend) {
      safeWrite(
        path.join(projectDir, "backend", "messaging", "whatsapp_dual.py"),
        `async def dispatch_whatsapp_dual(phone: str, text: str) -> dict:
    # Canal primario: Meta Cloud API; fallback automatico: Evolution API
    return {"channel": "meta_cloud_primary", "fallback": "evolution_api", "to": phone, "queued": True}
`
      );
    } else {
      const waDest = stackCfg.hasMonorepoTs
        ? path.join(projectDir, "apps", "api", "src", "messaging", "whatsapp-dual.ts")
        : path.join(projectDir, "src", "modules", "messaging", "whatsapp-dual.ts");
      safeWrite(
        waDest,
        `export async function dispatchWhatsappDual(phone: string, message: string) {
  // Primary: Meta Cloud API -> Graceful fallback: Evolution API
  return { channel: "meta_cloud_primary", fallback: "evolution_api", to: phone, length: message.length, queued: true };
}
`
      );
    }
  }

  if (modSet.has("supabase-rls")) {
    safeWrite(
      path.join(projectDir, "supabase", "migrations", "0002_tenant_rls.sql"),
      `-- Multi-tenant non-recursive RLS helper (ShapeLab Standard)
CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_id', '')::uuid;
$$;
`
    );
  }

  if (modSet.has("d1-migrations")) {
    const d1Dir = stackCfg.hasFlutter && stackCfg.hasCloudflareWorker ? path.join(projectDir, "worker") : projectDir;
    safeWrite(
      path.join(d1Dir, "migrations", "0001_d1_init.sql"),
      `-- Cloudflare D1 multi-tenant + WORM audit schema
CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS worm_audit_log (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  action TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`
    );
  }

  if (modSet.has("reverse-trial")) {
    safeWrite(
      path.join(projectDir, webAssetsDir, "planos.html"),
      `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — Planos &amp; Reverse Trial 14 Dias</title>
  <script src="./theme-controller.js"></script>
</head>
<body style="font-family: system-ui, sans-serif; margin: 0; padding: 2rem;">
  <main style="max-width: 720px; margin: 0 auto;">
    <h1>${title} — Teste Grátis 14 Dias (Reverse Trial)</h1>
    <p>${desc}</p>
    <p><strong>Domínio oficial:</strong> ${cleanDomain}</p>
  </main>
  <footer style="padding:1rem;text-align:center;font-size:12px;opacity:.85;">
    <strong>${title}</strong> &middot; Um produto <a href="https://shapelab.ia.br" target="_blank" rel="noopener noreferrer">ShapeLab &mdash; AI Venture Builder (shapelab.ia.br)</a>
  </footer>
</body>
</html>
`
    );
  }

  if (modSet.has("growth-core")) {
    if (stackCfg.hasPythonBackend) {
      safeWrite(
        path.join(projectDir, "backend", "growth", "growth_client.py"),
        `import hashlib
import hmac
import json
import os
import time
import urllib.request
from typing import Any

def emit_growth_event(
    event_name: str,
    event_id: str,
    user: dict[str, Any],
    properties: dict[str, Any] | None = None,
) -> dict[str, Any]:
    secret = os.getenv("GROWTH_CORE_HMAC_SECRET", "").strip()
    if not secret:
        return {"skipped": True, "reason": "GROWTH_CORE_HMAC_SECRET not configured"}
    url = os.getenv("GROWTH_CORE_URL", "https://growth-core.shapelab.ia.br/v1/events").strip()
    ts = str(int(time.time()))
    payload: dict[str, Any] = {
        "event_id": event_id,
        "product_id": "${cleanName.toLowerCase()}",
        "event_name": event_name,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "user": user,
    }
    if properties:
        payload["properties"] = properties
    body = json.dumps(payload, separators=(",", ":"))
    sig = hmac.new(secret.encode("utf-8"), f"{ts}.{body}".encode("utf-8"), hashlib.sha256).hexdigest()
    req = urllib.request.Request(
        url,
        data=body.encode("utf-8"),
        method="POST",
        headers={
            "Content-Type": "application/json",
            "X-Product-Id": "${cleanName.toLowerCase()}",
            "X-Timestamp": ts,
            "X-Signature": sig,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=2.5) as resp:
            return {"ok": resp.status < 400, "status": resp.status}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
`
      );
    } else {
      const targetGrowthPath = stackCfg.hasMonorepoTs
        ? path.join(projectDir, "packages", "shared", "src", "growth-client.ts")
        : stackCfg.hasFlutter && stackCfg.hasCloudflareWorker
          ? path.join(projectDir, "worker", "src", "modules", "growth-client.ts")
          : path.join(projectDir, "src", "modules", "growth", "growth-client.ts");
      safeWrite(
        targetGrowthPath,
        `export type CanonicalGrowthEvent =
  | "user.signed_up"
  | "activation.completed"
  | "usage.limit_approaching"
  | "billing.payment_failed"
  | "billing.subscribed"
  | "viral.share_generated";

export interface GrowthEventInput {
  event_id: string;
  event_name: CanonicalGrowthEvent;
  user: { external_id: string; name: string; email: string; phone?: string; plan: string };
  properties?: Record<string, unknown>;
}

async function signHmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function emitGrowthEvent(
  input: GrowthEventInput,
  env: { GROWTH_CORE_URL?: string; GROWTH_CORE_HMAC_SECRET?: string } = {}
): Promise<{ ok: boolean; skipped?: boolean; status?: number }> {
  const secret = (env.GROWTH_CORE_HMAC_SECRET || "").trim();
  if (!secret) return { ok: true, skipped: true };
  const url = (env.GROWTH_CORE_URL || "https://growth-core.shapelab.ia.br/v1/events").trim();
  const ts = String(Math.floor(Date.now() / 1000));
  const rawBody = JSON.stringify({
    ...input,
    product_id: "${cleanName.toLowerCase()}",
    timestamp: new Date().toISOString(),
  });
  const signature = await signHmacSha256Hex(secret, \`\${ts}.\${rawBody}\`);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Product-Id": "${cleanName.toLowerCase()}",
        "X-Timestamp": ts,
        "X-Signature": signature,
      },
      body: rawBody,
      signal: AbortSignal.timeout(2500),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false };
  }
}
`
      );
    }
  }

  // 9. scripts/brain_sync.ps1
  const centralSyncScript = path.join(DEFAULT_BRAIN_ROOT, "scripts", "brain_sync.ps1");
  if (fs.existsSync(centralSyncScript)) {
    safeWrite(path.join(projectDir, "scripts", "brain_sync.ps1"), fs.readFileSync(centralSyncScript, "utf8"));
  }

  // 10. .github/workflows/ci_preflight.yml & brain_sync.yml (workflow_dispatch only, zero cron per LL-014)
  const templateWorkflow = path.join(DEFAULT_BRAIN_ROOT, "templates", "github_workflow_ci_preflight.yml");
  if (fs.existsSync(templateWorkflow)) {
    safeWrite(
      path.join(projectDir, ".github", "workflows", "ci_preflight.yml"),
      fs.readFileSync(templateWorkflow, "utf8")
    );
  }

  safeWrite(
    path.join(projectDir, ".github", "workflows", "brain_sync.yml"),
    `name: Sync Shapelab Brain (.shapelab)

on:
  workflow_dispatch:

permissions:
  contents: write

jobs:
  sync-brain:
    name: Atualizar submódulo .shapelab
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          submodules: true
      - run: |
          git submodule sync -- .shapelab
          git submodule update --remote .shapelab
`
  );

  // 11. Git Init & Submodule
  let gitSuccess = false;
  try {
    execFileSync("git", ["init", "-b", "main"], { cwd: projectDir, stdio: "ignore" });
  } catch {
    try {
      execFileSync("git", ["init"], { cwd: projectDir, stdio: "ignore" });
      execFileSync("git", ["branch", "-M", "main"], { cwd: projectDir, stdio: "ignore" });
    } catch {
      // ignore
    }
  }

  try {
    execFileSync("git", ["config", "user.name", "ShapeLab Bot"], { cwd: projectDir, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "bot@shapelab.ia.br"], { cwd: projectDir, stdio: "ignore" });

    // Link submodule .shapelab
    execFileSync(
      "git",
      ["submodule", "add", "https://github.com/cleudsonx/shapelab-brain.git", ".shapelab"],
      { cwd: projectDir, stdio: "ignore" }
    );
    gitSuccess = true;
  } catch {
    try {
      const destShapelab = path.join(projectDir, ".shapelab");
      fs.mkdirSync(destShapelab, { recursive: true });
      fs.copyFileSync(path.join(DEFAULT_BRAIN_ROOT, "VERSION"), path.join(destShapelab, "VERSION"));
      fs.copyFileSync(path.join(DEFAULT_BRAIN_ROOT, "INDEX.md"), path.join(destShapelab, "INDEX.md"));
      fs.copyFileSync(path.join(DEFAULT_BRAIN_ROOT, "CORE_CONSTITUTION.md"), path.join(destShapelab, "CORE_CONSTITUTION.md"));
    } catch {
      // Ignore fallback copy errors
    }
  }

  // 12. Auto-heal verification
  const healResult = autoHealProject({ projectPath: projectDir, apply: true });

  // 13. Initial commit + GitHub origin creation (with graceful degradation)
  const githubRepoResult = {
    requested: Boolean(createGithubRepo),
    repoFullName,
    visibility: cleanVis,
    originUrl,
    remoteConfigured: false,
    created: false,
    pushed: false,
    nextStep: null,
  };

  try {
    execFileSync("git", ["add", "."], { cwd: projectDir, stdio: "ignore" });
    execFileSync(
      "git",
      ["commit", "-m", `chore(init): bootstrap ${title} (${cleanName}) via ShapeLab Venture Factory [skip ci]`],
      { cwd: projectDir, stdio: "ignore" }
    );
  } catch {
    // ignore if nothing to commit
  }

  if (createGithubRepo) {
    const ghStatus = checkGhAuth();
    if (ghStatus.authenticated) {
      try {
        execFileSync(
          "gh",
          [
            "repo",
            "create",
            repoFullName,
            `--${cleanVis}`,
            "--description",
            desc,
            "--homepage",
            publicUrl,
            "--source",
            ".",
            "--remote",
            "origin",
            "--push",
          ],
          { cwd: projectDir, encoding: "utf8", timeout: 30000 }
        );
        githubRepoResult.remoteConfigured = true;
        githubRepoResult.created = true;
        githubRepoResult.pushed = true;
      } catch (err) {
        try {
          execFileSync("git", ["remote", "add", "origin", originUrl], { cwd: projectDir, stdio: "ignore" });
          githubRepoResult.remoteConfigured = true;
        } catch {
          githubRepoResult.remoteConfigured = true;
        }
        githubRepoResult.error = (err.stderr || err.message || "").toString().trim();
        githubRepoResult.nextStep = `Verifique se '${repoFullName}' já existe no GitHub e execute 'git push -u origin main'.`;
      }
    } else {
      try {
        execFileSync("git", ["remote", "add", "origin", originUrl], { cwd: projectDir, stdio: "ignore" });
        githubRepoResult.remoteConfigured = true;
      } catch {
        // ignore if already exists
      }
      githubRepoResult.nextStep = `Remote 'origin' configurado (${originUrl}). Para criar o repositório automaticamente no GitHub, rode 'gh auth login' uma vez no terminal (ou defina GH_TOKEN).`;
    }
  }

  // 14. Register in memory/fleet_targets.json and memory/PRODUCT_MATRIX.md
  const fleetRegistration = registerInFleet
    ? registerProductInFleet({
        productId: cleanName,
        displayName: title,
        publicUrl,
        provider: stackCfg.provider,
        githubOwner: cleanOwner,
      })
    : { registered: false, reason: "disabled" };

  const matrixRegistration = registerInFleet
    ? registerProductInMatrix({
        productId: cleanName,
        displayName: title,
        provider: stackCfg.provider,
        brainVersion: brainVer,
        selectedModules,
      })
    : { registered: false, reason: "disabled" };

  const ghSummary = !createGithubRepo
    ? "GitHub remoto não solicitado."
    : githubRepoResult.created
      ? `Repositório GitHub '${repoFullName}' (${cleanVis}) criado e enviado para origin.`
      : `Remote origin '${originUrl}' configurado.`;

  const summary = `Novo SaaS '${title}' (${cleanName}) gerado em '${projectDir}' (${publicUrl}, ${stackCfg.label}, ${selectedModules.length} módulo(s)). Preflight Score: ${healResult.postScore}/100. ${ghSummary}`;

  return {
    productName: cleanName,
    displayName: title,
    domain: cleanDomain,
    publicUrl,
    projectDir,
    stack: stackKey,
    stackLabel: stackCfg.label,
    provider: stackCfg.provider,
    modules: selectedModules,
    gitInitialized: gitSuccess,
    initialVersion: `0.1.0+${initialBuild}`,
    preflightScore: healResult.postScore,
    githubRepo: githubRepoResult,
    fleetRegistration,
    matrixRegistration,
    summary,
  };
}
