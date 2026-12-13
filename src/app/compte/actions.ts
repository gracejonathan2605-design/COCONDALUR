"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyCustomer } from "@/lib/notifications";

const ERR: Record<string, string> = {
  too_late_to_cancel: "Le délai d’annulation est dépassé : contactez le centre.",
  not_cancellable: "Ce rendez-vous ne peut plus être annulé.",
  forbidden: "Action non autorisée.",
};

export async function cancelMyAppointment(_: unknown, formData: FormData): Promise<{ error?: string }> {
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Requête invalide." };
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: "Connexion requise." };
  const { data: appointment } = await sb.from("appointments").select("contact_name,contact_phone,contact_email,during,service:services(name)").eq("id", id.data).maybeSingle();
  const { error } = await sb.rpc("cancel_appointment", { p_id: id.data });
  if (error) return { error: ERR[Object.keys(ERR).find((k) => error.message.includes(k)) ?? ""] ?? "Annulation impossible." };
  try { await createAdminClient().from("notifications").insert({ user_id: user.id, title: "Rendez-vous annulé", body: "L’annulation de votre rendez-vous est confirmée." }); } catch { /* Le suivi reste visible dans l'historique même si le service de notification est indisponible. */ }
  const service = Array.isArray(appointment?.service) ? appointment.service[0] : appointment?.service;
  await notifyCustomer({ userId: user.id, event: "appointment_cancelled", entityId: id.data, email: appointment?.contact_email || user.email, phone: appointment?.contact_phone, name: appointment?.contact_name, subject: "Rendez-vous annulé", message: `L’annulation de votre rendez-vous${service?.name ? ` (${service.name})` : ""} est confirmée.` });
  revalidatePath("/compte");
  return {};
}

export async function rescheduleMyAppointment(_: unknown, formData: FormData): Promise<{ error?: string; success?: string }> {
  const id = z.string().uuid().safeParse(formData.get("id"));
  const start = z.string().datetime().safeParse(formData.get("start"));
  if (!id.success || !start.success) return { error: "Choisissez une date et un horaire valides." };
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: "Connexion requise." };
  const { error } = await sb.rpc("reschedule_appointment", { p_id: id.data, p_start: start.data });
  if (error) {
    if (error.message.includes("slot_unavailable")) return { error: "Ce créneau vient d’être pris. Choisissez-en un autre." };
    if (error.message.includes("not_reschedulable")) return { error: "Ce rendez-vous ne peut plus être déplacé." };
    return { error: "Le déplacement n’a pas abouti. Actualisez les créneaux et réessayez." };
  }
  try { await createAdminClient().from("notifications").insert({ user_id: user.id, title: "Rendez-vous déplacé", body: "Votre nouvel horaire est enregistré dans votre espace client." }); } catch { /* L'horaire mis à jour reste la source de vérité. */ }
  const { data: appointment } = await sb.from("appointments").select("contact_name,contact_phone,contact_email,service:services(name)").eq("id", id.data).maybeSingle();
  const service = Array.isArray(appointment?.service) ? appointment.service[0] : appointment?.service;
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Douala" }).format(new Date(start.data));
  await notifyCustomer({ userId: user.id, event: "appointment_rescheduled", entityId: id.data, idempotencySuffix: start.data, email: appointment?.contact_email || user.email, phone: appointment?.contact_phone, name: appointment?.contact_name, subject: "Rendez-vous déplacé", message: `Votre rendez-vous${service?.name ? ` (${service.name})` : ""} est déplacé au ${date}.` });
  revalidatePath("/compte");
  return { success: "Votre rendez-vous a été déplacé." };
}

const KINDS = ["whatsapp", "email", "marketing"] as const;

export async function setConsent(formData: FormData) {
  const kind = z.enum(KINDS).safeParse(formData.get("kind"));
  if (!kind.success) return;
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  await sb.from("customer_consents").insert({ user_id: user.id, kind: kind.data, granted: formData.get("granted") === "true" });
  revalidatePath("/compte");
}
