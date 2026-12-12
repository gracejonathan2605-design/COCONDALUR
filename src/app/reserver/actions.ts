"use server";

import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";

const schema = z.object({
  service: z.string().uuid(),
  professional: z.string().uuid(),
  start: z.string().datetime(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
});

export type BookingResult = { ok: true; id: string } | { ok: false; error: string };

/** Pose un hold temporaire puis soumet la demande. Le créneau est protégé en base (contrainte d'exclusion). */
export async function requestAppointment(input: unknown): Promise<BookingResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Mode démonstration : aucune réservation n’est enregistrée (Supabase non configuré)." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Veuillez vérifier vos coordonnées." };
  const v = parsed.data;

  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "Connectez-vous pour réserver." };

  const { data: id, error } = await sb.rpc("create_appointment_hold", {
    p_service: v.service, p_professional: v.professional, p_start: v.start,
    p_contact_name: v.name, p_contact_phone: v.phone, p_contact_email: v.email || null,
  });
  if (error) {
    if (error.message.includes("slot_unavailable")) return { ok: false, error: "Ce créneau vient d’être pris. Choisissez-en un autre." };
    logger.error("booking.hold", { error: error.message });
    return { ok: false, error: "Réservation impossible pour le moment." };
  }
  const { error: submitErr } = await sb.rpc("submit_appointment", { p_id: id });
  if (submitErr) {
    logger.error("booking.submit", { error: submitErr.message });
    return { ok: false, error: "Le créneau a expiré, veuillez recommencer." };
  }
  return { ok: true, id: id as string };
}
