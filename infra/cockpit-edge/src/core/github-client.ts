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
  const res = await ghFetch(`/repos/${owner}/${repo}/contents/${filePath}`, token);
  if (!res.ok || !res.data?.content) return null;
  const b64 = String(res.data.content).replace(/\s+/g, "");
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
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
