"use server";

import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyCustomer } from "@/lib/notifications";

const schema = z.object({
  service: z.string().uuid(),
  professional: z.string().uuid(),
  start: z.string().datetime(),
  participants: z.number().int().min(1).max(4).default(1),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
  benefitCode: z.string().trim().max(40).optional(),
});

export type BookingResult = { ok: true; id: string } | { ok: false; error: string; errorCode?: "auth_required" };

/** Pose un hold temporaire puis soumet la demande. Le créneau est protégé en base (contrainte d'exclusion). */
export async function requestAppointment(input: unknown): Promise<BookingResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Mode démonstration : aucune réservation n’est enregistrée (Supabase non configuré)." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Veuillez vérifier vos coordonnées." };
  const v = parsed.data;

  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "Connectez-vous pour réserver.", errorCode: "auth_required" };

  const benefitCode = v.benefitCode?.trim() || "";
  const isLoyaltyCode = benefitCode.toUpperCase().startsWith("CDA20-");
  const { data: id, error } = await sb.rpc("create_appointment_hold_with_benefits", {
    p_service: v.service, p_professional: v.professional, p_start: v.start,
    p_contact_name: v.name, p_contact_phone: v.phone, p_contact_email: v.email || null, p_participants: v.participants,
    p_coupon: isLoyaltyCode ? benefitCode : null,
    p_discovery_voucher: benefitCode && !isLoyaltyCode ? benefitCode : null,
  });
  if (error) {
    if (error.message.includes("slot_unavailable")) return { ok: false, error: "Ce créneau vient d’être pris. Choisissez-en un autre." };
    if (error.message.includes("invalid_coupon")) return { ok: false, error: "Code fidélité invalide, expiré ou déjà utilisé." };
    if (error.message.includes("invalid_discovery_voucher")) return { ok: false, error: "Bon découverte invalide, expiré ou seuil minimum de 30 000 FCFA non atteint." };
    logger.error("booking.hold", { error: error.message });
    return { ok: false, error: "Réservation impossible pour le moment." };
  }
  const { error: submitErr } = await sb.rpc("submit_appointment", { p_id: id });
  if (submitErr) {
    logger.error("booking.submit", { error: submitErr.message });
    return { ok: false, error: "Le créneau a expiré, veuillez recommencer." };
  }
  try { await createAdminClient().from("notifications").insert({ user_id: user.id, title: "Demande de rendez-vous reçue", body: "Votre demande est enregistrée. L’équipe vous confirmera le créneau dans votre espace client." }); } catch { /* La demande reste enregistrée même si l'inbox est momentanément indisponible. */ }
  const { data: service } = await sb.from("services").select("name").eq("id", v.service).maybeSingle();
  const appointmentDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Douala" }).format(new Date(v.start));
  await notifyCustomer({
    userId: user.id, event: "appointment_received", entityId: String(id), email: v.email || user.email,
    phone: v.phone, name: v.name, subject: "Demande de rendez-vous reçue",
      message: `Votre demande pour ${service?.name ?? "votre soin"} le ${appointmentDate} est enregistrée. Le paiement se fera au centre à votre arrivée ; l’équipe doit confirmer le créneau.`,
  });
  return { ok: true, id: id as string };
}
