/**
 * ShapeLab Remote MCP Server (Stateless JSON-RPC 2.0 over HTTP POST /mcp)
 * Enables cloud agents & remote IDEs to query shapelab-brain without cloning locally.
 */

import { ghGetFileText } from "./github-client";
import { searchSemanticIndex, type SemanticIndex } from "./semantic-search-edge";

export interface McpEdgeContext {
  owner: string;
  brainRepo: string;
  token?: string;
  loadSnapshot: (forceRefresh?: boolean) => Promise<any>;
  loadSemanticIndex: () => Promise<SemanticIndex | null>;
}

const MCP_RESOURCES = [
  {
    uri: "brain://constitution",
    name: "ShapeLab Core Constitution",
    description: "Diretrizes técnicas e de governança inegociáveis da ShapeLab.",
    mimeType: "text/markdown",
    path: "CORE_CONSTITUTION.md",
  },
  {
    uri: "brain://matrix",
    name: "ShapeLab Product Matrix",
    description: "Matriz de adoção de skills e status de sincronia entre produtos.",
    mimeType: "text/markdown",
    path: "memory/PRODUCT_MATRIX.md",
  },
  {
    uri: "brain://tech-radar",
    name: "ShapeLab Tech Radar",
    description: "Radar de tecnologias aprovadas (ADOTAR), experimentais e banidas.",
    mimeType: "text/markdown",
    path: "memory/TECH_RADAR.md",
  },
  {
    uri: "brain://lessons",
    name: "ShapeLab Lessons Learned",
    description: "Base viva de incidentes resolvidos e soluções padrão ShapeLab.",
    mimeType: "text/markdown",
    path: "memory/LESSONS_LEARNED.md",
  },
  {
    uri: "brain://brand/manifest",
    name: "ShapeLab Brand Manifest",
    description: "Tokens visuais oficiais, paleta Prism S Neon e targets PWA/SEO/Mobile.",
    mimeType: "application/json",
    path: "assets/brand/brand_manifest.json",
  },
];

const MCP_TOOLS = [
  {
    name: "brain_semantic_search",
    description: "Busca semântica BM25+ sobre skills, lições aprendidas, constituição e ADRs do shapelab-brain.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Consulta em linguagem natural (PT ou EN)." },
        topK: { type: "number", description: "Máximo de resultados (padrão 5, máximo 15)." },
        category: { type: "string", description: "Filtro opcional de categoria (security, payments, devops, etc.)." },
        docType: { type: "string", description: "Filtro opcional de tipo (skill, lesson, constitution, etc.)." },
      },
      required: ["query"],
    },
  },
  {
    name: "brain_fleet_status",
    description: "Retorna o snapshot atual da frota ShapeLab (versão central, HEAD, sincronia dos produtos e vacinas).",
    inputSchema: {
      type: "object",
      properties: {
        forceRefresh: { type: "boolean", description: "Se true, ignora o cache de 2 min." },
      },
    },
  },
];

function ok(id: any, result: any) {
  return { jsonrpc: "2.0", id, result };
}

function err(id: any, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

export async function handleMcpJsonRpc(body: any, ctx: McpEdgeContext): Promise<any | null> {
  if (!body || typeof body !== "object" || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return err(body?.id ?? null, -32600, "Invalid JSON-RPC 2.0 request");
  }

  const { id, method, params } = body;
  if (method === "notifications/initialized") {
    return null;
  }

  if (method === "initialize") {
    return ok(id, {
      protocolVersion: params?.protocolVersion || "2024-11-05",
      capabilities: { resources: {}, tools: {} },
      serverInfo: { name: "shapelab-brain-mcp-edge", version: "4.0.0" },
    });
  }

  if (method === "ping") {
    return ok(id, {});
  }

  if (method === "resources/list") {
    return ok(id, {
      resources: MCP_RESOURCES.map(({ uri, name, description, mimeType }) => ({ uri, name, description, mimeType })),
    });
  }

  if (method === "resources/read") {
    const uri = String(params?.uri || "");
    const res = MCP_RESOURCES.find((r) => r.uri === uri);
    if (!res) {
      return err(id, -32002, `Resource not found: ${uri}`);
    }
    const text = await ghGetFileText(ctx.owner, ctx.brainRepo, res.path, ctx.token);
    if (text === null) {
      return err(id, -32002, `Unable to fetch resource content: ${res.path}`);
    }
    return ok(id, { contents: [{ uri: res.uri, mimeType: res.mimeType, text }] });
  }

  if (method === "tools/list") {
    return ok(id, { tools: MCP_TOOLS });
  }

  if (method === "tools/call") {
    const toolName = String(params?.name || "");
    const args = params?.arguments || {};

    if (toolName === "brain_semantic_search") {
      const query = String(args.query || "").trim();
      if (!query) return err(id, -32602, "Argument 'query' is required");
      const index = await ctx.loadSemanticIndex();
      if (!index) return err(id, -32000, "Semantic index unavailable");
      const result = searchSemanticIndex(index, {
        query,
        topK: args.topK,
        category: args.category,
        docType: args.docType,
      });
      return ok(id, { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] });
    }

    if (toolName === "brain_fleet_status") {
      const snap = await ctx.loadSnapshot(Boolean(args.forceRefresh));
      return ok(id, { content: [{ type: "text", text: JSON.stringify(snap, null, 2) }] });
    }

    return err(id, -32601, `Unknown tool: ${toolName}`);
  }

  return err(id, -32601, `Method not found: ${method}`);
}
