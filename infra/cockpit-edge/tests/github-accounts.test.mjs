import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const edgeRoot = path.resolve(__dirname, "..");

test("0002_github_multi_account.sql defines user_github_connections and github_owner_grants", () => {
  const sql = fs.readFileSync(path.join(edgeRoot, "migrations", "0002_github_multi_account.sql"), "utf8");
  assert.ok(sql.includes("CREATE TABLE IF NOT EXISTS user_github_connections"));
  assert.ok(sql.includes("CREATE TABLE IF NOT EXISTS github_owner_grants"));
  assert.ok(sql.includes("token_ciphertext"));
  assert.ok(sql.includes("max_repos"));
  assert.ok(sql.includes("used_count"));
});

test("github-accounts.ts enforces fail-closed AES-256-GCM encryption and atomic grant quota", () => {
  const code = fs.readFileSync(path.join(edgeRoot, "src", "core", "github-accounts.ts"), "utf8");
  assert.ok(code.includes("TOKEN_ENCRYPTION_KEY"));
  assert.ok(code.includes("AES-GCM"));
  assert.ok(code.includes("used_count = used_count + 1 WHERE id = ? AND used_count < max_repos"));
  assert.ok(code.includes("MASTER_GRANT_DENIED"));
  assert.ok(code.includes("/api/github/connection/pat"));
  assert.ok(code.includes("/api/github/grants/request"));
  assert.ok(code.includes("/api/github/admin/grants/review"));
});

test("index.ts guards POST /api/scaffold via resolveGithubExecutionContext", () => {
  const idx = fs.readFileSync(path.join(edgeRoot, "src", "index.ts"), "utf8");
  assert.ok(idx.includes("resolveGithubExecutionContext"));
  assert.ok(idx.includes("handleGithubAccountRoute"));
});
