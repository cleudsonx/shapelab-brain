/**
 * GitHub-First REST API Client for ShapeLab Cockpit Edge
 */

export async function ghFetch(path: string, token?: string, init: RequestInit = {}) {
  const url = path.startsWith("https://") ? path : `https://api.github.com${path}`;
  const headers = new Headers(init.headers || {});
  headers.set("Accept", "application/vnd.github+json");
  headers.set("User-Agent", "ShapeLab-Cockpit-Edge/1.0");
  headers.set("X-GitHub-Api-Version", "2022-11-28");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const resp = await fetch(url, { ...init, headers });
  const text = await resp.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { ok: resp.ok, status: resp.status, data: json };
}

export async function ghGetFileText(owner: string, repo: string, filePath: string, token?: string): Promise<string | null> {
  return ghGetFileTextAtRef(owner, repo, filePath, undefined, token);
}

export async function ghGetFileTextAtRef(
  owner: string,
  repo: string,
  filePath: string,
  ref?: string,
  token?: string
): Promise<string | null> {
  const qs = ref ? `?ref=${encodeURIComponent(ref)}` : "";
  const res = await ghFetch(`/repos/${owner}/${repo}/contents/${filePath}${qs}`, token);
  if (!res.ok || !res.data?.content) return null;
  const b64 = String(res.data.content).replace(/\s+/g, "");
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Updates a git submodule pointer (mode 160000) directly via GitHub Git Data API.
 * Zero GitHub Actions minutes, atomic fast-forward commit with [skip ci].
 */
export async function ghUpdateSubmodulePointer(
  owner: string,
  repo: string,
  submodulePath: string,
  targetCommitSha: string,
  message: string,
  token: string,
  fetchFn?: typeof fetch
): Promise<{ ok: boolean; status: number; commitSha?: string; error?: string }> {
  const doFetch = async (path: string, init: RequestInit = {}) => {
    if (!fetchFn) return ghFetch(path, token, init);
    const url = path.startsWith("https://") ? path : `https://api.github.com${path}`;
    const headers = new Headers(init.headers || {});
    headers.set("Accept", "application/vnd.github+json");
    headers.set("User-Agent", "ShapeLab-Cockpit-Edge/1.0");
    headers.set("X-GitHub-Api-Version", "2022-11-28");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    const resp = await fetchFn(url, { ...init, headers });
    const data = await resp.json().catch(() => null);
    return { ok: resp.ok, status: resp.status, data };
  };

  // Fast path: try heads/main first (saves 1 subrequest per repo on Cloudflare Free 50-subrequest cap)
  let branch = "main";
  let refRes = await doFetch(`/repos/${owner}/${repo}/git/ref/heads/${branch}`);
  if (refRes.status === 404) {
    const repoRes = await doFetch(`/repos/${owner}/${repo}`);
    if (!repoRes.ok || !repoRes.data?.default_branch) {
      return { ok: false, status: repoRes.status, error: repoRes.data?.message || "Failed to read default_branch" };
    }
    branch = String(repoRes.data.default_branch);
    refRes = await doFetch(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
  }
  if (!refRes.ok || !refRes.data?.object?.sha) {
    return { ok: false, status: refRes.status, error: refRes.data?.message || `Failed to read ref heads/${branch}` };
  }
  const baseCommitSha = String(refRes.data.object.sha);

  const commitRes = await doFetch(`/repos/${owner}/${repo}/git/commits/${baseCommitSha}`);
  if (!commitRes.ok || !commitRes.data?.tree?.sha) {
    return { ok: false, status: commitRes.status, error: commitRes.data?.message || "Failed to read base commit tree" };
  }
  const baseTreeSha = String(commitRes.data.tree.sha);

  const newTreeRes = await doFetch(`/repos/${owner}/${repo}/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: [{ path: submodulePath, mode: "160000", type: "commit", sha: targetCommitSha }],
    }),
  });
  if (!newTreeRes.ok || !newTreeRes.data?.sha) {
    return { ok: false, status: newTreeRes.status, error: newTreeRes.data?.message || "Failed to create tree" };
  }

  const newCommitRes = await doFetch(`/repos/${owner}/${repo}/git/commits`, {
    method: "POST",
    body: JSON.stringify({
      message,
      tree: String(newTreeRes.data.sha),
      parents: [baseCommitSha],
    }),
  });
  if (!newCommitRes.ok || !newCommitRes.data?.sha) {
    return { ok: false, status: newCommitRes.status, error: newCommitRes.data?.message || "Failed to create commit" };
  }
  const newCommitSha = String(newCommitRes.data.sha);

  const updateRefRes = await doFetch(`/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: newCommitSha, force: false }),
  });
  if (!updateRefRes.ok) {
    return { ok: false, status: updateRefRes.status, error: updateRefRes.data?.message || "Failed to advance branch ref" };
  }

  return { ok: true, status: 200, commitSha: newCommitSha };
}

export async function ghPutFile(
  owner: string,
  repo: string,
  filePath: string,
  content: string,
  message: string,
  token: string,
  sha?: string
) {
  const bytes = new TextEncoder().encode(content);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin);
  return ghFetch(`/repos/${owner}/${repo}/contents/${filePath}`, token, {
    method: "PUT",
    body: JSON.stringify({
      message,
      content: b64,
      ...(sha ? { sha } : {}),
    }),
  });
}

export function parseProductMatrix(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  const headerLine = lines.find((l) => l.startsWith("| Skill Oficial"));
  const headers = headerLine
    ? headerLine.split("|").map((c) => c.trim()).filter(Boolean).slice(1)
    : ["B2B-personal-ia", "ReformAI", "Smart-EV-Hub"];
  const colKeys = headers.map((h) => h.split(" ")[0].replace(/`/g, "").trim());
  const rows = lines.filter((l) => l.startsWith("| `skills/"));
  return rows.map((row) => {
    const cols = row.split("|").map((c) => c.trim()).filter(Boolean);
    const obj: Record<string, string> = { skill: cols[0]?.replace(/`/g, "") || "" };
    colKeys.forEach((key, idx) => {
      obj[key] = cols[idx + 1] || "";
    });
    return obj;
  });
}
