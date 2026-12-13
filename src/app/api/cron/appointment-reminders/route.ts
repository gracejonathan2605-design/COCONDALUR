import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyCustomer, type NotificationEvent } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Cron non configuré" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (process.env.ENABLE_APPOINTMENT_REMINDERS !== "true") return NextResponse.json({ skipped: true, reason: "Rappels désactivés pendant la première phase." });
  const admin = createAdminClient();
  const now = new Date();
  const { data, error } = await admin.rpc("enqueue_appointment_reminders", { p_now: now.toISOString() });
  if (error) return NextResponse.json({ error: "Rappels indisponibles" }, { status: 500 });
  const { data: deliveries } = await admin.from("appointment_reminder_deliveries")
    .select("appointment_id,reminder_kind,appointment:appointments(id,user_id,contact_name,contact_email,contact_phone,during,service:services(name))")
    .gte("created_at", new Date(now.getTime() - 26 * 60 * 60 * 1000).toISOString()).order("created_at", { ascending: false }).limit(100);
  for (const delivery of deliveries ?? []) {
    const appointment = Array.isArray(delivery.appointment) ? delivery.appointment[0] : delivery.appointment;
    if (!appointment?.user_id) continue;
    const service = Array.isArray(appointment.service) ? appointment.service[0] : appointment.service;
    const rawStart = String(appointment.during ?? "").replace(/^[[(]/, "").split(",")[0].replaceAll('"', "").trim();
    const when = Number.isNaN(Date.parse(rawStart)) ? "l’horaire indiqué dans votre espace client" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Douala" }).format(new Date(rawStart));
    const isDayBefore = delivery.reminder_kind === "day_before";
    const user = appointment.contact_email ? null : await admin.auth.admin.getUserById(appointment.user_id);
    const event: NotificationEvent = isDayBefore ? "appointment_reminder_day_before" : "appointment_reminder_soon";
    await notifyCustomer({
      userId: appointment.user_id, event, entityId: delivery.appointment_id,
      email: appointment.contact_email || user?.data.user?.email, phone: appointment.contact_phone,
      name: appointment.contact_name, subject: isDayBefore ? "Rappel : rendez-vous demain" : "Rappel : rendez-vous bientôt",
      message: `${isDayBefore ? "Votre rendez-vous est demain" : "Votre rendez-vous approche"}${service?.name ? ` (${service.name})` : ""} : ${when}.`,
    });
  }
  return NextResponse.json({ created: data ?? 0, processed: deliveries?.length ?? 0 });
}
