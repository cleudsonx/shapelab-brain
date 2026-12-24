import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ghUpdateSubmodulePointer } from "../src/core/github-client.ts";

test("ghUpdateSubmodulePointer updates 160000 gitlink atomically via Git Data API", async () => {
  const calls = [];
  const mockFetch = async (url, init = {}) => {
    const method = init.method || "GET";
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method, body });

    if (url.endsWith("/repos/cleudsonx/B2B-personal-ia")) {
      return new Response(JSON.stringify({ default_branch: "main" }), { status: 200 });
    }
    if (url.endsWith("/git/ref/heads/main")) {
      return new Response(JSON.stringify({ object: { sha: "base-commit-sha" } }), { status: 200 });
    }
    if (url.endsWith("/git/commits/base-commit-sha")) {
      return new Response(JSON.stringify({ tree: { sha: "base-tree-sha" } }), { status: 200 });
    }
    if (url.endsWith("/git/trees") && method === "POST") {
      return new Response(JSON.stringify({ sha: "new-tree-sha" }), { status: 201 });
    }
    if (url.endsWith("/git/commits") && method === "POST") {
      return new Response(JSON.stringify({ sha: "new-commit-sha" }), { status: 201 });
    }
    if (url.endsWith("/git/refs/heads/main") && method === "PATCH") {
      return new Response(JSON.stringify({ object: { sha: "new-commit-sha" } }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: "unexpected" }), { status: 404 });
  };

  const res = await ghUpdateSubmodulePointer(
    "cleudsonx",
    "B2B-personal-ia",
    ".shapelab",
    "target-brain-sha",
    "chore(shapelab): sync .shapelab to v2.20.21 [skip ci]",
    "ghp_test_token",
    mockFetch,
  );

  assert.equal(res.ok, true);
  assert.equal(res.commitSha, "new-commit-sha");

  const treeCall = calls.find((c) => c.url.endsWith("/git/trees"));
  assert.equal(treeCall.body.base_tree, "base-tree-sha");
  assert.deepEqual(treeCall.body.tree, [
    { path: ".shapelab", mode: "160000", type: "commit", sha: "target-brain-sha" },
  ]);

  const refPatch = calls.find((c) => c.method === "PATCH");
  assert.equal(refPatch.body.sha, "new-commit-sha");
  assert.equal(refPatch.body.force, false);
});

test("cockpit_app.html does not fake LOCAL SYNC success on failed /api/sync", () => {
  const html = fs.readFileSync(path.resolve("scripts/cockpit_app.html"), "utf-8");
  assert.doesNotMatch(html, /LOCAL SYNC/);
  assert.match(html, /Falha no sync global:/);
  assert.match(html, /Falha no sync de \$\{prodId\}:/);
});
