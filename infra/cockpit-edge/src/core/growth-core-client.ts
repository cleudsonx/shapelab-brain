/**
 * ShapeLab Cockpit Edge -> Growth Core Sentinel Reporter (HMAC-SHA256)
 * Sends monitoring state transitions (incident_opened / incident_recovered) to
 * growth-core POST /v1/sentinel/ingest so it can update fleet_incidents, audit WORM,
 * log sentinel_triage actions, and trigger proactive product adjustments.
 *
 * Strictly fail-safe / non-blocking with 4s timeout and graceful degradation.
 */

import type { Env } from "./access-guard";

export interface GrowthSentinelEvent {
  product_id: string;
  probe_url?: string;
  status: "HEALTHY" | "DEGRADED" | "OFFLINE";
  event_type: "incident_opened" | "incident_ongoing" | "incident_recovered";
  http_status?: number | null;
  rtt_ms?: number;
  error_message?: string | null;
  checked_at?: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signHmacSha256(secret: string, timestamp: string, rawBody: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${rawBody}`));
  return `sha256=${bytesToHex(new Uint8Array(sig))}`;
}

export async function reportSentinelChangesToGrowthCore(
  env: Env,
  events: GrowthSentinelEvent[],
  options: { fetchImpl?: typeof fetch; nowSeconds?: number } = {}
): Promise<{ sent: boolean; skipped?: boolean; reason?: string; status?: number }> {
  if (!Array.isArray(events) || events.length === 0) {
    return { sent: false, skipped: true, reason: "no_events" };
  }

  const secret = ((env as any).GROWTH_CORE_SENTINEL_SECRET || "").trim();
  if (!secret) {
    return { sent: false, skipped: true, reason: "GROWTH_CORE_SENTINEL_SECRET not configured" };
  }

  const baseUrl = ((env as any).GROWTH_CORE_URL || "https://growth-core.shapelab.ia.br").trim().replace(/\/+$/, "");
  const endpoint = `${baseUrl}/v1/sentinel/ingest`;
  const timestamp = String(options.nowSeconds ?? Math.floor(Date.now() / 1000));
  const rawBody = JSON.stringify({
    source: "cockpit-edge-sentinel",
    generated_at: new Date().toISOString(),
    events,
  });

  try {
    const signature = await signHmacSha256(secret, timestamp, rawBody);
    const fetchFn = options.fetchImpl ?? fetch;
    const res = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Source": "cockpit-edge-sentinel",
        "X-Timestamp": timestamp,
        "X-Signature": signature,
        "User-Agent": "ShapeLab-Edge-Sentinel/4.0",
      },
      signal: AbortSignal.timeout(4000),
      body: rawBody,
    });
    return { sent: res.ok, status: res.status, reason: res.ok ? undefined : `HTTP ${res.status}` };
  } catch (err: any) {
    return { sent: false, reason: err?.message || "timeout_or_network_error" };
  }
}
