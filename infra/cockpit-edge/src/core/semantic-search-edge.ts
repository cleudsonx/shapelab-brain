/**
 * ShapeLab Edge Semantic Search (Zero-Deps BM25+ / TF-IDF over precomputed memory/semantic_index.json)
 * Runs natively inside Cloudflare Workers with zero filesystem access and zero external APIs.
 */

export interface SemanticChunk {
  chunkId: string;
  file: string;
  docType: string;
  category: string;
  priorityTier?: string;
  boostWeight?: number;
  docTitle?: string;
  sectionTitle?: string;
  headingPath?: string[];
  tags?: string[];
  startLine?: number;
  endLine?: number;
  text?: string;
}

export interface SemanticIndex {
  version: string;
  generatedAt?: string;
  totalChunks: number;
  avgDocLen?: number;
  idf?: Record<string, number>;
  chunks: SemanticChunk[];
}

export interface EdgeSearchOptions {
  query: string;
  topK?: number;
  category?: string;
  docType?: string;
  minScore?: number;
}

const STOPWORDS = new Set([
  "a", "ao", "as", "com", "como", "da", "das", "de", "do", "dos", "e", "em", "na", "nas", "no", "nos",
  "o", "os", "ou", "para", "por", "que", "se", "um", "uma", "the", "and", "or", "for", "to", "of", "in",
  "on", "with", "how", "is", "are", "be",
]);

const SYNONYMS: Record<string, string[]> = {
  passkey: ["webauthn", "cbor", "cose", "signcount", "fido2"],
  passkeys: ["webauthn", "cbor", "cose", "signcount", "fido2"],
  webhook: ["idempotency_key", "asaas", "evolution", "jws", "assinatura"],
  pagamento: ["asaas", "split", "bcb4893", "worm", "jws", "pix"],
  pix: ["asaas", "split", "bcb4893", "worm", "jws"],
  "multi-tenant": ["rls", "tenant_id", "supabase", "d1"],
  duplicidade: ["idempotencia", "for update", "double-spend", "event_id"],
  contraste: ["wcag", "dual-theme", "prism", "neon"],
  "erro-500": ["sanitizacao", "correlation_id", "crash shield", "health"],
  cache: ["ota", "version.json", "no-store", "cache-busting"],
};

function normalize(text: string): string {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function tokenize(text: string, expand = false): string[] {
  const parts = normalize(text)
    .replace(/[`*_~#|>[\]().,:;!?&="']/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

  const out: string[] = [];
  for (const w of parts) {
    out.push(w);
    if (w.includes("-") || w.includes("_")) {
      for (const sub of w.split(/[-_]+/)) {
        if (sub.length >= 2 && !STOPWORDS.has(sub)) out.push(sub);
      }
    }
    if (expand && SYNONYMS[w]) {
      for (const syn of SYNONYMS[w]) {
        for (const sTok of normalize(syn).split(/\s+/)) {
          if (sTok.length >= 2) out.push(sTok);
        }
      }
    }
  }
  return out;
}

export function searchSemanticIndex(index: SemanticIndex, options: EdgeSearchOptions) {
  const query = String(options.query || "").trim();
  const topK = Math.min(15, Math.max(1, Number(options.topK) || 5));
  const minScore = options.minScore === undefined ? 0.1 : Number(options.minScore);
  const categoryFilter = options.category ? normalize(options.category) : "";
  const docTypeFilter = options.docType ? normalize(options.docType) : "";

  if (!query || !Array.isArray(index?.chunks) || index.chunks.length === 0) {
    return { query, matchedCount: 0, totalChunks: index?.totalChunks || 0, matches: [] };
  }

  const queryTerms = Array.from(new Set(tokenize(query, true)));
  const idfMap = index.idf || {};
  const avgDocLen = index.avgDocLen || 150;
  const k1 = 1.4;
  const b = 0.7;

  const scored: Array<{ rawScore: number; chunk: SemanticChunk; snippet: string }> = [];

  for (const chunk of index.chunks) {
    if (categoryFilter && normalize(chunk.category) !== categoryFilter) continue;
    if (docTypeFilter && normalize(chunk.docType) !== docTypeFilter) continue;

    const titleText = `${chunk.docTitle || ""} ${chunk.sectionTitle || ""} ${(chunk.headingPath || []).join(" ")} ${(chunk.tags || []).join(" ")}`;
    const bodyText = chunk.text || "";
    const titleTokens = tokenize(titleText, false);
    const bodyTokens = tokenize(bodyText, false);
    const docLen = Math.max(1, bodyTokens.length);

    const titleSet = new Set(titleTokens);
    const tf = new Map<string, number>();
    for (const tok of bodyTokens) {
      tf.set(tok, (tf.get(tok) || 0) + 1);
    }

    let score = 0;
    let hits = 0;
    for (const term of queryTerms) {
      const idf = idfMap[term] ?? 1.2;
      const freq = tf.get(term) || 0;
      if (freq > 0) {
        hits++;
        const bm25 = (freq * (k1 + 1)) / (freq + k1 * (1 - b + (b * docLen) / avgDocLen));
        score += bm25 * idf;
      }
      if (titleSet.has(term)) {
        hits++;
        score += 1.6 * idf;
      }
    }

    if (hits === 0) continue;
    score *= chunk.boostWeight || 1.0;

    const snippet = bodyText.replace(/\s+/g, " ").trim().slice(0, 280);
    scored.push({ rawScore: score, chunk, snippet });
  }

  scored.sort((a, b) => b.rawScore - a.rawScore);
  const maxScore = scored[0]?.rawScore || 1;

  const matches = scored
    .map((item) => {
      const normScore = Number((item.rawScore / maxScore).toFixed(4));
      return {
        chunkId: item.chunk.chunkId,
        file: item.chunk.file,
        category: item.chunk.category,
        docType: item.chunk.docType,
        docTitle: item.chunk.docTitle,
        sectionTitle: item.chunk.sectionTitle,
        startLine: item.chunk.startLine,
        endLine: item.chunk.endLine,
        score: normScore,
        snippet: item.snippet,
        ref: item.chunk.startLine && item.chunk.endLine
          ? `${item.chunk.file}#L${item.chunk.startLine}-L${item.chunk.endLine}`
          : item.chunk.file,
      };
    })
    .filter((m) => m.score >= minScore)
    .slice(0, topK);

  return {
    query,
    engine: "edge-bm25",
    totalChunks: index.totalChunks,
    matchedCount: matches.length,
    matches,
  };
}
