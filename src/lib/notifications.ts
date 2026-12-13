import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { SITE } from "@/lib/site";

export type NotificationEvent =
  | "appointment_received"
  | "appointment_confirmed"
  | "appointment_cancelled"
  | "appointment_rescheduled"
  | "appointment_reminder_day_before"
  | "appointment_reminder_soon"
  | "order_received"
  | "order_paid";

export type CustomerNotification = {
  userId: string;
  event: NotificationEvent;
  entityId: string;
  idempotencySuffix?: string;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  subject: string;
  message: string;
};

type Channel = "email" | "whatsapp";
type LogRow = {
  id: string;
  user_id: string | null;
  event: NotificationEvent;
  channel: Channel;
  recipient: string;
  idempotency_key: string | null;
  payload: Record<string, unknown> | null;
  status: string;
  attempt_count: number;
};

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || SITE.baseUrl).replace(/\/$/, "");
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

export function normalizeWhatsAppPhone(value: string): string | null {
  let digits = value.replace(/[^\d+]/g, "").replace(/^00/, "+");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (/^[236]\d{8}$/.test(digits)) digits = `237${digits}`;
  return /^\d{10,15}$/.test(digits) ? digits : null;
}

export function isNotificationProviderConfigured(channel: Channel): boolean {
  if (channel === "email") return Boolean(process.env.EMAIL_PROVIDER_API_KEY && process.env.EMAIL_FROM);
  return Boolean(process.env.WHATSAPP_PROVIDER_API_KEY && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_TEMPLATE_NAME);
}

function recipientFor(channel: Channel, input: CustomerNotification): string | null {
  if (channel === "email") {
    const email = input.email?.trim();
    return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
  }
  return input.phone ? normalizeWhatsAppPhone(input.phone) : null;
}

async function enqueue(input: CustomerNotification, channel: Channel, recipient: string): Promise<string | null> {
  const suffix = input.idempotencySuffix ? `:${input.idempotencySuffix}` : "";
  const key = `${input.event}:${input.entityId}${suffix}:${channel}`.slice(0, 240);
  const payload = { name: input.name?.trim() || "Bonjour", subject: input.subject, message: input.message, url: `${siteUrl()}/compte` };
  const { data, error } = await createAdminClient().rpc("enqueue_notification_log", {
    p_user_id: input.userId,
    p_event: input.event,
    p_channel: channel,
    p_recipient: recipient,
    p_idempotency_key: key,
    p_entity_id: input.entityId,
    p_payload: payload,
  });
  if (error || !data) {
    logger.error("notification.enqueue", { channel, event: input.event, error: error?.message ?? "empty id" });
    return null;
  }
  return String(data);
}

async function allowedByPreference(userId: string | null, channel: Channel): Promise<boolean> {
  if (!userId) return false;
  const { data, error } = await createAdminClient().from("customer_consents")
    .select("granted,created_at").eq("user_id", userId).eq("kind", channel).order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error("preferences_unavailable");
  return data?.[0]?.granted === true;
}

async function providerRequest(log: LogRow, payload: Record<string, unknown>): Promise<string> {
  const name = String(payload.name || "Bonjour");
  const subject = String(payload.subject || "Information de COCON d’ALUR");
  const message = String(payload.message || "Consultez votre espace client pour le détail.");
  const url = String(payload.url || `${siteUrl()}/compte`);

  if (log.channel === "email") {
    const apiKey = process.env.EMAIL_PROVIDER_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) throw new Error("provider_not_configured");
    const html = `<div style="font-family:Arial,sans-serif;color:#123b25;max-width:600px;margin:auto;padding:24px"><p>Bonjour ${escapeHtml(name)},</p><h1 style="font-size:22px">${escapeHtml(subject)}</h1><p style="line-height:1.6">${escapeHtml(message).replace(/\n/g, "<br>")}</p><p><a href="${escapeHtml(url)}" style="display:inline-block;background:#174b2e;color:white;padding:12px 18px;border-radius:24px;text-decoration:none">Ouvrir mon espace client</a></p><p style="font-size:12px;color:#667">${escapeHtml(SITE.name)} · ${escapeHtml(SITE.phone)}</p></div>`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": log.idempotency_key ?? log.id },
      body: JSON.stringify({ from, to: [log.recipient], subject, html, text: `Bonjour ${name},\n\n${subject}\n${message}\n\nEspace client : ${url}\n${SITE.name}` }),
      signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json().catch(() => ({})) as { id?: string; message?: string; error?: { message?: string } };
    if (!response.ok || !result.id) throw new Error(result.message ?? result.error?.message ?? `resend_http_${response.status}`);
    return result.id;
  }

  const token = process.env.WHATSAPP_PROVIDER_API_KEY;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  if (!token || !phoneId || !templateName) throw new Error("provider_not_configured");
  const version = process.env.WHATSAPP_GRAPH_API_VERSION || "v27.0";
  const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr";
  const response = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: log.recipient,
      type: "template",
      template: {
        name: templateName,
        language: { code: language },
        components: [{ type: "body", parameters: [
          { type: "text", text: name },
          { type: "text", text: subject },
          { type: "text", text: message },
          { type: "text", text: url },
        ] }],
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => ({})) as { messages?: { id?: string }[]; error?: { message?: string } };
  const messageId = result.messages?.[0]?.id;
  if (!response.ok || !messageId) throw new Error(result.error?.message ?? `whatsapp_http_${response.status}`);
  return messageId;
}

export async function dispatchNotificationLog(id: string): Promise<void> {
  const admin = createAdminClient();
  const { data: row, error: readError } = await admin.from("notification_logs")
    .select("id,user_id,event,channel,recipient,idempotency_key,payload,status,attempt_count").eq("id", id).maybeSingle();
  if (readError || !row) return;
  const log = row as LogRow;
  if (log.status === "failed" && log.attempt_count >= 5) return;
  const { data: claimed, error: claimError } = await admin.rpc("claim_notification_log", { p_id: id });
  if (claimError || claimed !== true) return;

  try {
    if (!(await allowedByPreference(log.user_id, log.channel))) {
      await admin.from("notification_logs").update({ status: "skipped", error: "Canal non autorisé dans les préférences client.", updated_at: new Date().toISOString() }).eq("id", id);
      return;
    }
    if (!isNotificationProviderConfigured(log.channel)) {
      await admin.from("notification_logs").update({ status: "not_configured", error: "Configuration du fournisseur ou de l’expéditeur manquante.", updated_at: new Date().toISOString() }).eq("id", id);
      return;
    }
    const providerMessageId = await providerRequest(log, log.payload ?? {});
    const { error } = await admin.from("notification_logs").update({ status: "sent", provider_message_id: providerMessageId, error: null, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) logger.error("notification.log_update", { channel: log.channel, event: log.event, error: error.message });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "Erreur de transport inconnue";
    const status = message === "provider_not_configured" ? "not_configured" : "failed";
    await admin.from("notification_logs").update({ status, error: message, updated_at: new Date().toISOString() }).eq("id", id);
    logger.error("notification.delivery", { channel: log.channel, event: log.event, status, error: message });
  }
}

export async function notifyCustomer(input: CustomerNotification): Promise<void> {
  const channels: Channel[] = ["email", "whatsapp"];
  await Promise.all(channels.map(async (channel) => {
    const recipient = recipientFor(channel, input);
    if (!recipient) return;
    try {
      const id = await enqueue(input, channel, recipient);
      if (id) await dispatchNotificationLog(id);
    } catch (error) {
      logger.error("notification.unavailable", { channel, event: input.event, error: error instanceof Error ? error.message : "unknown" });
    }
  }));
}

export async function dispatchPendingNotifications(limit = 20): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("notification_logs")
    .select("id,channel").in("status", ["queued", "failed", "not_configured"])
    .order("updated_at", { ascending: true }).limit(limit);
  if (error) {
    logger.error("notification.outbox_read", { error: error.message });
    return 0;
  }
  let attempted = 0;
  for (const row of data ?? []) {
    if (!isNotificationProviderConfigured(row.channel as Channel)) continue;
    await dispatchNotificationLog(row.id);
    attempted++;
  }
  return attempted;
}
