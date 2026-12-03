/**
 * ShapeLab Cloudflare Edge Provisioner
 * Audits wrangler.jsonc, GitHub Actions secret names, DNS reachability, and generates provisioning commands.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DEFAULT_BRAIN_ROOT =
  process.env.SHAPELAB_BRAIN_ROOT ||
  path.join(os.homedir(), "OneDrive", "Documentos", "PROJETOS 2026", "shapelab-brain");

export const BRAIN_EDGE_PROVISIONER_TOOL = {
  name: "brain_edge_provisioner",
  description:
    "Audita e prepara o provisionamento Cloudflare Edge (wrangler.jsonc, rota custom_domain, D1 binding, status DNS ao vivo e nomes de Secrets no GitHub Actions) para qualquer produto ShapeLab.",
  inputSchema: {
    type: "object",
    properties: {
      productId: {
        type: "string",
        description: "Identificador do produto em memory/fleet_targets.json (ex: 'mecanic-saas', 'petloop-saas').",
      },
      domain: {
        type: "string",
        description: "Domínio ou subdomínio opcional (padrão: lido de fleet_targets.json).",
      },
      d1DatabaseName: {
        type: "string",
        description: "Nome opcional do banco D1 (padrão: '<productId>-db').",
      },
      owner: {
        type: "string",
        description: "Dono do repositório GitHub (padrão: 'cleudsonx').",
      },
      apply: {
        type: "boolean",
        description: "Se true e ainda não existir wrangler.jsonc no projeto, gera o arquivo wrangler.jsonc inicial.",
      },
    },
    required: ["productId"],
  },
};

function loadTargets() {
  try {
    const targetsPath = path.join(DEFAULT_BRAIN_ROOT, "memory", "fleet_targets.json");
    const parsed = JSON.parse(fs.readFileSync(targetsPath, "utf8"));
    return Array.isArray(parsed?.targets) ? parsed.targets : [];
  } catch {
    return [];
  }
}

export async function provisionEdgeTarget({
  productId,
  domain,
  d1DatabaseName,
  owner = process.env.SHAPELAB_GITHUB_OWNER || "cleudsonx",
  apply = false,
} = {}) {
  if (!productId || typeof productId !== "string") {
    return { error: "Parâmetro 'productId' é obrigatório." };
  }

  const targets = loadTargets();
  const target = targets.find((t) => t.productId === productId);
  if (!target) {
    return { error: `Produto '${productId}' não encontrado em memory/fleet_targets.json.` };
  }

  const prodPath = path.resolve(DEFAULT_BRAIN_ROOT, "..", productId);
  if (!fs.existsSync(prodPath)) {
    return { error: `Diretório do produto não encontrado em '${prodPath}'.` };
  }

  const resolvedDomain = (domain || target.url || `${productId}.shapelab.ia.br`)
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .trim();
  const publicUrl = `https://${resolvedDomain}`;
  const dbName = (d1DatabaseName || `${productId}-db`).trim();

  const wranglerCandidates = [
    "wrangler.jsonc",
    "worker/wrangler.jsonc",
    "backend/wrangler.jsonc",
    "infra/cloudflare/wrangler.jsonc",
    "wrangler.toml",
    "worker/wrangler.toml",
  ];
  const foundWranglers = wranglerCandidates.filter((rel) => fs.existsSync(path.join(prodPath, rel)));

  let generatedWrangler = null;
  if (apply && foundWranglers.length === 0) {
    const destRel = fs.existsSync(path.join(prodPath, "worker")) ? "worker/wrangler.jsonc" : "wrangler.jsonc";
    const destFull = path.join(prodPath, destRel);
    fs.mkdirSync(path.dirname(destFull), { recursive: true });
    fs.writeFileSync(
      destFull,
      JSON.stringify(
        {
          $schema: "node_modules/wrangler/config-schema.json",
          name: `${productId}-api`,
          main: "src/index.ts",
          compatibility_date: new Date().toISOString().slice(0, 10),
          vars: {
            APP_PUBLIC_URL: publicUrl,
            APP_DOMAIN: resolvedDomain,
          },
          routes: [{ pattern: resolvedDomain, custom_domain: true }],
          d1_databases: [
            {
              binding: "DB",
              database_name: dbName,
              database_id: "CONFIGURE_VIA_WRANGLER_D1_CREATE",
            },
          ],
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
    foundWranglers.push(destRel);
    generatedWrangler = destRel;
  }

  let githubSecrets = [];
  let secretsError = null;
  try {
    const raw = execFileSync("gh", ["secret", "list", "--repo", `${owner}/${productId}`, "--json", "name"], {
      encoding: "utf8",
      timeout: 8000,
    });
    githubSecrets = JSON.parse(raw).map((s) => s.name);
  } catch (err) {
    secretsError = (err.stderr || err.message || "").toString().split(/\r?\n/)[0];
  }

  let dnsProbe = { url: publicUrl, reachable: false, statusCode: null };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(publicUrl, { method: "GET", signal: controller.signal });
    clearTimeout(timer);
    dnsProbe = { url: publicUrl, reachable: resp.status < 500, statusCode: resp.status };
  } catch (err) {
    dnsProbe = { url: publicUrl, reachable: false, statusCode: null, error: err.message };
  }

  const commands = [
    `npx.cmd wrangler d1 create ${dbName}`,
    `npx.cmd wrangler deploy`,
    `gh secret set CLOUDFLARE_API_TOKEN --repo ${owner}/${productId}`,
    `gh secret set CLOUDFLARE_ACCOUNT_ID --repo ${owner}/${productId}`,
  ];

  return {
    productId,
    domain: resolvedDomain,
    publicUrl,
    d1DatabaseName: dbName,
    wranglerFiles: foundWranglers,
    generatedWrangler,
    githubSecrets,
    hasCloudflareTokenSecret: githubSecrets.includes("CLOUDFLARE_API_TOKEN"),
    secretsError,
    dnsProbe,
    commands,
    summary: `Edge Provisioner (${productId}): ${foundWranglerSummary(foundWranglers)} • DNS ${dnsProbe.reachable ? `OK (HTTP ${dnsProbe.statusCode})` : "Pendente"} • ${githubSecrets.length} secret(s) no GitHub.`,
  };
}

function foundWranglerSummary(list) {
  return list.length ? `wrangler: ${list.join(", ")}` : "sem wrangler.jsonc";
}
