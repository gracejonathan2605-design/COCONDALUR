"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { logger } from "@/lib/logger";

const schema = z.object({
  id: z.string().uuid(),
  status: z.enum(["confirmed", "completed", "no_show", "cancelled"]),
});

export async function setAppointmentStatus(form: FormData) {
  const { sb } = await requireStaff(["wellness_manager"]);
  const parsed = schema.safeParse({ id: form.get("id"), status: form.get("status") });
  if (!parsed.success) redirect("/admin/rendez-vous?status=error");
  const { error } = await sb.rpc("set_appointment_status", { p_id: parsed.data.id, p_status: parsed.data.status });
  if (error) {
    logger.error("admin.appointment.status", { code: error.code, message: error.message });
    redirect("/admin/rendez-vous?status=error");
  }
  revalidatePath("/admin/rendez-vous");
  revalidatePath("/admin");
  redirect("/admin/rendez-vous?status=saved");
}
