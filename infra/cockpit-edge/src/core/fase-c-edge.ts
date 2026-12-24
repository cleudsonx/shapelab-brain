/**
 * ShapeLab Cockpit Edge — Fase C Pure Helpers
 *   - Curator Radar 1-Click Lesson Promotion (PR-first via GitHub API)
 *   - Edge Matrix Reconcile & Modernization Advisor
 *   - Fleet Blueprint Diff (compare reference product against fleet)
 */

export function bumpPatchSemver(ver: string): string {
  const m = String(ver || "2.20.0").trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return "2.20.1";
  return `${m[1]}.${m[2]}.${Number(m[3]) + 1}`;
}

export function computeNextLessonId(lessonsMarkdown: string): string {
  let maxNum = 0;
  const re = /\bLL-(\d{3,})\b/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(lessonsMarkdown || "")) !== null) {
    const n = Number(match[1]);
    if (n > maxNum) maxNum = n;
  }
  return `LL-${String(maxNum + 1).padStart(3, "0")}`;
}

export function buildLessonEntry(
  candidate: {
    productId: string;
    hash?: string;
    subject: string;
    score?: number;
    suggestedDomain?: string;
    filesChanged?: string[];
  },
  lessonId: string,
  dateStr: string = new Date().toISOString().slice(0, 10)
): string {
  const files = Array.isArray(candidate.filesChanged) && candidate.filesChanged.length > 0
    ? candidate.filesChanged.slice(0, 6).map((f) => `\`${f}\``).join(", ")
    : "ver commit de origem";
  const score = Number(candidate.score ?? 7);
  const hash = candidate.hash ? ` \`${candidate.hash}\`` : "";
  return `\n## ${lessonId} — ${candidate.subject} (${dateStr})\n- **Origem:** \`${candidate.productId}\`${hash} (Radar Score \`${score}/10\`)\n- **Domínio sugerido:** \`${candidate.suggestedDomain || "skills/"}\`\n- **Arquivos:** ${files}\n- **Padrão promovido:** Registrado via **Curator Radar 1-Clique** no Cockpit Edge. Revisar e detalhar gotchas se aplicável antes do merge.\n`;
}

function classifyCell(raw: unknown): "active" | "partial" | "pending" | "na" {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("—") || s.startsWith("-")) return "na";
  const lower = s.toLowerCase();
  if (s.includes("✅") || lower.includes("origem") || lower.includes("ativo")) return "active";
  if (s.includes("🟡") || lower.includes("parcial") || lower.includes("dual-gateway")) return "partial";
  if (s.includes("⏳") || lower.includes("pendente") || lower.includes("planejado")) return "pending";
  return "partial";
}

export function computeProductCoverage(vaccines: Array<Record<string, any>>, productId: string): { applicable: number; pct: number | null } {
  let applicable = 0;
  let score = 0;
  for (const row of vaccines || []) {
    const cls = classifyCell(row[productId]);
    if (cls === "na") continue;
    applicable++;
    if (cls === "active") score += 1;
    else if (cls === "partial") score += 0.5;
  }
  return { applicable, pct: applicable > 0 ? Math.round((score / applicable) * 100) : null };
}

export function computeMatrixReconcile(snapshot: {
  products: Array<any>;
  vaccines: Array<Record<string, any>>;
}) {
  const products = (snapshot.products || []).map((p) => {
    const cov = computeProductCoverage(snapshot.vaccines || [], p.id);
    const alerts: string[] = [];
    if (p.hasSubmodule !== false && p.status !== "OK") alerts.push("Submódulo .shapelab pendente de sync SemVer");
    if (p.sentinel?.status === "OFFLINE") alerts.push("Sentinel OFFLINE");
    else if (p.sentinel?.status === "DEGRADED") alerts.push(`Sentinel DEGRADED (HTTP ${p.sentinel.httpStatus ?? "err"})`);
    if (cov.applicable === 0) alerts.push("Sem coluna na Matriz de Vacinas");
    else if (cov.pct !== null && cov.pct < 60) alerts.push(`Cobertura de vacinas abaixo de 60% (${cov.pct}%)`);
    return {
      productId: p.id,
      displayName: p.displayName,
      coveragePct: cov.pct ?? 0,
      applicableVaccines: cov.applicable,
      alerts,
    };
  });
  const totalAlerts = products.reduce((sum, p) => sum + p.alerts.length, 0);
  return {
    products,
    totalAlerts,
    summary: `Matriz reconciliada no Edge: ${products.length} produtos avaliados, ${totalAlerts} alerta(s) encontrado(s).`,
  };
}

export function computeModernizationFindings(snapshot: {
  products: Array<any>;
  vaccines: Array<Record<string, any>>;
}) {
  const findings: Array<{ severity: "HIGH" | "MEDIUM" | "LOW"; productId: string; file: string; title: string }> = [];

  for (const p of snapshot.products || []) {
    if (p.sentinel?.status === "OFFLINE") {
      findings.push({
        severity: "HIGH",
        productId: p.id,
        file: p.sentinel.probeUrl || "health",
        title: `Endpoint OFFLINE (${p.sentinel.errorMessage || "unreachable"}) — verificar logs/rollback`,
      });
    } else if (p.sentinel?.status === "DEGRADED") {
      findings.push({
        severity: "HIGH",
        productId: p.id,
        file: p.sentinel.probeUrl || "health",
        title: `Endpoint DEGRADED (HTTP ${p.sentinel.httpStatus ?? "err"})`,
      });
    } else if (p.sentinel && p.sentinel.rttMs > 2500) {
      findings.push({
        severity: "MEDIUM",
        productId: p.id,
        file: "edge/latency",
        title: `Latência alta no Sentinel (${p.sentinel.rttMs}ms > 2500ms) — otimizar cold start/cache`,
      });
    }

    if (p.hasSubmodule !== false && p.status !== "OK") {
      findings.push({
        severity: "MEDIUM",
        productId: p.id,
        file: ".shapelab",
        title: `Submódulo desatualizado (v${p.shapelabVersion}) — usar Sync 1-Clique`,
      });
    }

    const cov = computeProductCoverage(snapshot.vaccines || [], p.id);
    if (cov.applicable > 0 && cov.pct !== null && cov.pct < 70) {
      findings.push({
        severity: "LOW",
        productId: p.id,
        file: "PRODUCT_MATRIX.md",
        title: `Cobertura de vacinas em ${cov.pct}% — revisar lacunas no Blueprint Diff`,
      });
    }
  }

  const order = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  return {
    findings,
    summary: `Modernization Advisor (Edge): ${findings.length} oportunidade(s) priorizada(s).`,
  };
}

export function computeBlueprintDiff(
  vaccines: Array<Record<string, any>>,
  baseProductId: string,
  targetProductIds: string[]
) {
  const baseActive = (vaccines || []).filter((row) => classifyCell(row[baseProductId]) === "active");
  const diffs = targetProductIds
    .filter((pid) => pid && pid !== baseProductId)
    .map((pid) => {
      const missing: Array<{ skill: string; currentStatus: "pending" | "partial" }> = [];
      for (const row of baseActive) {
        const cls = classifyCell(row[pid]);
        if (cls === "pending" || cls === "partial") {
          missing.push({ skill: String(row.skill || ""), currentStatus: cls });
        }
      }
      return { productId: pid, missingCount: missing.length, missing };
    })
    .filter((d) => d.missingCount > 0)
    .sort((a, b) => b.missingCount - a.missingCount);

  return {
    baseProductId,
    baseActiveCount: baseActive.length,
    diffs,
    summary: `Blueprint Diff (${baseProductId}): ${diffs.length} produto(s) com oportunidades de adoção.`,
  };
}
