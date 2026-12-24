import test from "node:test";
import assert from "node:assert/strict";
import {
  bumpPatchSemver,
  computeNextLessonId,
  buildLessonEntry,
  computeMatrixReconcile,
  computeModernizationFindings,
  computeBlueprintDiff,
} from "../src/core/fase-c-edge.ts";

test("bumpPatchSemver and computeNextLessonId increment correctly", () => {
  assert.equal(bumpPatchSemver("2.20.22"), "2.20.23");
  assert.equal(computeNextLessonId("## LL-038\n## LL-039"), "LL-040");
  const entry = buildLessonEntry(
    { productId: "growth-core", hash: "cf234eb", subject: "Sentinel ingest HMAC", score: 9, suggestedDomain: "skills/sre/" },
    "LL-040",
    "2026-12-24",
  );
  assert.match(entry, /## LL-040 — Sentinel ingest HMAC \(2026-12-24\)/);
  assert.match(entry, /cf234eb/);
});

test("computeMatrixReconcile and computeModernizationFindings prioritize Sentinel & sync issues", () => {
  const snapshot = {
    products: [
      { id: "B2B-personal-ia", displayName: "Mr. Coach", hasSubmodule: true, status: "OK", sentinel: { status: "HEALTHY", rttMs: 120 } },
      { id: "mecanic-saas", displayName: "Mecanic Lab", hasSubmodule: true, status: "PENDING_SYNC", shapelabVersion: "2.20.15", sentinel: { status: "OFFLINE", errorMessage: "timeout", probeUrl: "https://m.shapelab.ia.br" } },
    ],
    vaccines: [
      { skill: "skills/payments/asaas_split.md", "B2B-personal-ia": "✅ Origem", "mecanic-saas": "⏳ Pendente" },
      { skill: "skills/security/auth_anti_takeover.md", "B2B-personal-ia": "✅ Origem", "mecanic-saas": "✅" },
    ],
  };

  const rec = computeMatrixReconcile(snapshot);
  assert.equal(rec.products[0].coveragePct, 100);
  assert.equal(rec.products[1].coveragePct, 50);
  assert.ok(rec.totalAlerts >= 2);

  const adv = computeModernizationFindings(snapshot);
  assert.equal(adv.findings[0].severity, "HIGH");
  assert.equal(adv.findings[0].productId, "mecanic-saas");
});

test("computeBlueprintDiff detects missing skills against base product", () => {
  const vaccines = [
    { skill: "skills/payments/asaas_split.md", "B2B-personal-ia": "✅ Origem", "mecanic-saas": "⏳ Pendente", "ReformAI": "✅" },
    { skill: "skills/growth/whatsapp_dual_channel.md", "B2B-personal-ia": "✅ Origem", "mecanic-saas": "🟡 Parcial", "ReformAI": "✅" },
  ];
  const diff = computeBlueprintDiff(vaccines, "B2B-personal-ia", ["B2B-personal-ia", "mecanic-saas", "ReformAI"]);
  assert.equal(diff.baseActiveCount, 2);
  assert.equal(diff.diffs.length, 1);
  assert.equal(diff.diffs[0].productId, "mecanic-saas");
  assert.equal(diff.diffs[0].missingCount, 2);
});
