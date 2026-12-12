"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { logger } from "@/lib/logger";

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const scheduleSchema = z.object({
  kind: z.enum(["availability", "break"]),
  professionalId: z.string().uuid(),
  weekday: z.coerce.number().int().min(0).max(6),
  start: timeSchema,
  end: timeSchema,
}).refine((value) => value.end > value.start);

function value(form: FormData, key: string) {
  const raw = form.get(key);
  return typeof raw === "string" ? raw.trim() : "";
}

function finish(status: "saved" | "deleted" | "error"): never {
  revalidatePath("/admin/planning");
  revalidatePath("/reserver");
  redirect(`/admin/planning?status=${status}`);
}

export async function saveSchedule(form: FormData) {
  const { sb } = await requireStaff(["wellness_manager"]);
  const parsed = scheduleSchema.safeParse({
    kind: value(form, "kind"),
    professionalId: value(form, "professionalId"),
    weekday: value(form, "weekday"),
    start: value(form, "start"),
    end: value(form, "end"),
  });
  if (!parsed.success) finish("error");
  const schedule = parsed.data;
  const table = schedule.kind === "availability" ? "professional_availabilities" : "professional_breaks";
  const { error } = await sb.from(table).insert({
    professional_id: schedule.professionalId,
    weekday: schedule.weekday,
    start_time: schedule.start,
    end_time: schedule.end,
  });
  if (error) {
    logger.error("admin.schedule.save", { code: error.code, message: error.message });
    finish("error");
  }
  finish("saved");
}

const deleteSchema = z.object({ kind: z.enum(["availability", "break"]), id: z.string().uuid() });

export async function deleteSchedule(form: FormData) {
  const { sb } = await requireStaff(["wellness_manager"]);
  const parsed = deleteSchema.safeParse({ kind: value(form, "kind"), id: value(form, "id") });
  if (!parsed.success) finish("error");
  const table = parsed.data.kind === "availability" ? "professional_availabilities" : "professional_breaks";
  const { error } = await sb.from(table).delete().eq("id", parsed.data.id);
  if (error) {
    logger.error("admin.schedule.delete", { code: error.code, message: error.message });
    finish("error");
  }
  finish("deleted");
}
