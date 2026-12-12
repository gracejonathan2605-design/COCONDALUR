"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logNotification } from "@/lib/notifications";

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
  const { error } = await sb.rpc("cancel_appointment", { p_id: id.data });
  if (error) return { error: ERR[Object.keys(ERR).find((k) => error.message.includes(k)) ?? ""] ?? "Annulation impossible." };
  if (user.email) await logNotification({ userId: user.id, event: "appointment_cancelled", channel: "email", recipient: user.email });
  revalidatePath("/compte");
  return {};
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
