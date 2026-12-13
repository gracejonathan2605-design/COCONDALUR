"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyCustomer } from "@/lib/notifications";

const schema = z.object({
  id: z.string().uuid(),
  status: z.enum(["confirmed", "completed", "no_show", "cancelled"]),
});
const rescheduleSchema = z.object({ id: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/) });
const idSchema = z.string().uuid();

function doualaDateTimeIso(date: string, time: string) {
  return new Date(`${date}T${time}:00+01:00`).toISOString();
}

export async function rescheduleAppointment(form: FormData) {
  const { sb } = await requireStaff(["wellness_manager"]);
  const parsed = rescheduleSchema.safeParse({ id: form.get("id"), date: form.get("date"), time: form.get("time") });
  if (!parsed.success) redirect("/admin/rendez-vous?status=error");
  const start = doualaDateTimeIso(parsed.data.date, parsed.data.time);
  const { data: appointment } = await sb.from("appointments").select("user_id,contact_name,contact_phone,contact_email,service:services(name)").eq("id", parsed.data.id).is("deleted_at", null).maybeSingle();
  const { error } = await sb.rpc("admin_reschedule_appointment", { p_id: parsed.data.id, p_start: start });
  if (error) {
    logger.error("admin.appointment.reschedule", { code: error.code, message: error.message });
    redirect("/admin/rendez-vous?status=error");
  }
  if (appointment?.user_id) {
    const admin = createAdminClient();
    const authUser = appointment.contact_email ? null : await admin.auth.admin.getUserById(appointment.user_id);
    const service = Array.isArray(appointment.service) ? appointment.service[0] : appointment.service;
    const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Douala" }).format(new Date(start));
    await notifyCustomer({ userId: appointment.user_id, event: "appointment_rescheduled", entityId: parsed.data.id, idempotencySuffix: start, email: appointment.contact_email || authUser?.data.user?.email, phone: appointment.contact_phone, name: appointment.contact_name, subject: "Horaire de votre rendez-vous modifié", message: `Votre rendez-vous${service?.name ? ` (${service.name})` : ""} est déplacé au ${when}. Le paiement se fera au centre à votre arrivée.` });
  }
  revalidatePath("/admin/rendez-vous");
  revalidatePath("/admin");
  redirect("/admin/rendez-vous?status=saved");
}

export async function deleteAppointment(form: FormData) {
  const { sb } = await requireStaff(["wellness_manager"]);
  const parsed = idSchema.safeParse(form.get("id"));
  if (!parsed.success) redirect("/admin/rendez-vous?status=error");
  const { data: appointment } = await sb.from("appointments").select("user_id,status,contact_name,contact_phone,contact_email,during,service:services(name)").eq("id", parsed.data).is("deleted_at", null).maybeSingle();
  const { error } = await sb.rpc("admin_delete_appointment", { p_id: parsed.data });
  if (error) {
    logger.error("admin.appointment.delete", { code: error.code, message: error.message });
    redirect("/admin/rendez-vous?status=error");
  }
  if (appointment?.user_id && ["pending", "confirmed", "hold"].includes(appointment.status)) {
    const admin = createAdminClient();
    const authUser = appointment.contact_email ? null : await admin.auth.admin.getUserById(appointment.user_id);
    const service = Array.isArray(appointment.service) ? appointment.service[0] : appointment.service;
    const range = String(appointment.during ?? "").replace(/^[[(]/, "").split(",")[0].replaceAll('"', "").trim();
    const when = Number.isNaN(Date.parse(range)) ? "prévu dans votre espace client" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Douala" }).format(new Date(range));
    await notifyCustomer({ userId: appointment.user_id, event: "appointment_cancelled", entityId: parsed.data, idempotencySuffix: "admin-delete", email: appointment.contact_email || authUser?.data.user?.email, phone: appointment.contact_phone, name: appointment.contact_name, subject: "Votre rendez-vous a été annulé", message: `Votre rendez-vous${service?.name ? ` (${service.name})` : ""} du ${when} a été annulé par le centre. Contactez-nous pour choisir un autre créneau.` });
  }
  revalidatePath("/admin/rendez-vous");
  revalidatePath("/admin");
  redirect("/admin/rendez-vous?status=deleted");
}

export async function setAppointmentStatus(form: FormData) {
  const { sb } = await requireStaff(["wellness_manager"]);
  const parsed = schema.safeParse({ id: form.get("id"), status: form.get("status") });
  if (!parsed.success) redirect("/admin/rendez-vous?status=error");
  const { data: appointment } = await sb.from("appointments").select("user_id,contact_name,contact_phone,contact_email,during,service:services(name)").eq("id", parsed.data.id).maybeSingle();
  const { error } = await sb.rpc("set_appointment_status", { p_id: parsed.data.id, p_status: parsed.data.status });
  if (error) {
    logger.error("admin.appointment.status", { code: error.code, message: error.message });
    redirect("/admin/rendez-vous?status=error");
  }
  if (appointment?.user_id) {
    const title = parsed.data.status === "confirmed" ? "Rendez-vous confirmé" : parsed.data.status === "cancelled" ? "Rendez-vous annulé" : parsed.data.status === "completed" ? "Soin terminé" : "Mise à jour de rendez-vous";
    const body = parsed.data.status === "confirmed" ? "Votre créneau est confirmé. Retrouvez les détails dans votre espace client. Le règlement se fera au centre à votre arrivée." : `Le statut de votre rendez-vous a été mis à jour : ${parsed.data.status}.`;
    try { await createAdminClient().from("notifications").insert({ user_id: appointment.user_id, title, body }); } catch { logger.warn("appointment.notification", { appointmentId: parsed.data.id }); }
    if (parsed.data.status === "confirmed" || parsed.data.status === "cancelled") {
      const admin = createAdminClient();
      const authUser = appointment.contact_email ? null : await admin.auth.admin.getUserById(appointment.user_id);
      const service = Array.isArray(appointment.service) ? appointment.service[0] : appointment.service;
      const range = String(appointment.during ?? "").replace(/^[[(]/, "").split(",")[0].replaceAll('"', "").trim();
      const when = Number.isNaN(Date.parse(range)) ? "l’horaire indiqué dans votre espace client" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Douala" }).format(new Date(range));
      await notifyCustomer({
        userId: appointment.user_id, event: parsed.data.status === "confirmed" ? "appointment_confirmed" : "appointment_cancelled",
        entityId: parsed.data.id, email: appointment.contact_email || authUser?.data.user?.email, phone: appointment.contact_phone, name: appointment.contact_name,
        subject: parsed.data.status === "confirmed" ? "Votre rendez-vous est confirmé" : "Rendez-vous annulé par le centre",
        message: parsed.data.status === "confirmed"
          ? `Votre rendez-vous${service?.name ? ` (${service.name})` : ""} est confirmé pour le ${when}. Le règlement se fera au centre à votre arrivée.`
          : `Votre rendez-vous${service?.name ? ` (${service.name})` : ""} du ${when} a été annulé. Contactez le centre si vous souhaitez le reprogrammer.`,
      });
    }
  }
  revalidatePath("/admin/rendez-vous");
  revalidatePath("/admin");
  redirect("/admin/rendez-vous?status=saved");
}
