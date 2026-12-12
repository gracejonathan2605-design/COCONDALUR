import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

export type NotificationEvent = "appointment_cancelled" | "appointment_received" | "order_received";

/**
 * Journalise une notification. Aucun fournisseur email/WhatsApp n'est intégré : le statut est donc
 * "not_configured" (jamais "sent"). Un futur fournisseur mettra à jour le statut réel (sent/delivered/failed).
 * Le contenu ne contient jamais de donnée de santé.
 */
export async function logNotification(input: { userId: string; event: NotificationEvent; channel: "email" | "whatsapp"; recipient: string }) {
  const configured = Boolean(process.env.EMAIL_PROVIDER_API_KEY) && input.channel === "email";
  if (configured) logger.warn("notification.provider_not_implemented", { channel: input.channel });
  const { error } = await createAdminClient().from("notification_logs").insert({
    user_id: input.userId, event: input.event, channel: input.channel, recipient: input.recipient, status: "not_configured",
    error: "Aucun fournisseur d’envoi intégré",
  });
  if (error) logger.error("notification.log_failed", { error: error.message });
}
