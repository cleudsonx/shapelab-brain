/**
 * ShapeLab Cockpit Edge — Graceful Admin WhatsApp Webhook Notifier (Zero Cost)
 * Supports generic WhatsApp webhooks (Evolution API, n8n, custom relay) with 4s timeout
 * and graceful degradation (never blocks register/grant flows if unconfigured or unreachable).
 */

import type { Env } from "./access-guard";

export interface AdminAlertPayload {
  event: "NEW_USER_PENDING" | "GITHUB_GRANT_REQUESTED" | "FLEET_SENTINEL_ALERT";
  title: string;
  actorEmail: string;
  detail: string;
  actionUrl: string;
}

export async function notifyAdminWhatsApp(env: Env, payload: AdminAlertPayload): Promise<{ sent: boolean; reason?: string }> {
  const webhookUrl = ((env as any).WHATSAPP_WEBHOOK_URL || "").trim();
  if (!webhookUrl) {
    return { sent: false, reason: "WHATSAPP_WEBHOOK_URL not configured" };
  }

  const secret = ((env as any).WHATSAPP_WEBHOOK_SECRET || "").trim();
  const targetPhone = ((env as any).ADMIN_WHATSAPP_NUMBER || "").trim();
  const isEvolution = /\/message\/sendText\//i.test(webhookUrl);
  const messageText = `🛡️ *ShapeLab Cockpit — ${payload.title}*\n• Solicitante: ${payload.actorEmail}\n• Detalhe: ${payload.detail}\n• Validar agora: ${payload.actionUrl}`;

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "ShapeLab-Cockpit-Edge/4.0",
    };
    if (secret) {
      headers[isEvolution ? "apikey" : "X-ShapeLab-Webhook-Secret"] = secret;
    }

    const body = isEvolution
      ? { number: targetPhone, text: messageText }
      : {
          event: payload.event,
          to: targetPhone || undefined,
          number: targetPhone || undefined,
          text: messageText,
          message: messageText,
          data: payload,
          timestamp: new Date().toISOString(),
        };

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify(body),
    });
    return { sent: res.ok, reason: res.ok ? undefined : `HTTP ${res.status}` };
  } catch (err: any) {
    return { sent: false, reason: err?.message || "timeout_or_network_error" };
  }
}
