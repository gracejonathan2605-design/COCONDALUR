"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { logger } from "@/lib/logger";

const schema = z.object({
  id: z.string().uuid().nullable(),
  categoryId: z.string().uuid(),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1200),
  duration: z.coerce.number().int().min(5).max(480),
  prep: z.coerce.number().int().min(0).max(240),
  price: z.coerce.number().int().min(0).max(100_000_000),
  active: z.boolean(),
  professionalIds: z.array(z.string().uuid()).max(50),
}).refine((value) => !value.active || value.professionalIds.length > 0, {
  message: "Une prestation publiée doit être attribuée à au moins un professionnel.",
});

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function finish(status: "saved" | "error"): never {
  revalidatePath("/admin/prestations");
  revalidatePath("/reserver");
  revalidatePath("/centre");
  revalidatePath("/");
  redirect(`/admin/prestations?status=${status}`);
}

export async function saveService(form: FormData) {
  const { sb } = await requireStaff(["wellness_manager"]);
  const id = text(form, "id");
  const parsed = schema.safeParse({
    id: id || null,
    categoryId: text(form, "categoryId"),
    slug: text(form, "slug"),
    name: text(form, "name"),
    description: text(form, "description"),
    duration: text(form, "duration"),
    prep: text(form, "prep") || "0",
    price: text(form, "price"),
    active: form.get("active") === "on",
    professionalIds: form.getAll("professionalIds").filter((value): value is string => typeof value === "string"),
  });
  if (!parsed.success) finish("error");
  const service = parsed.data;
  const { error } = await sb.rpc("admin_save_service", {
    p_id: service.id,
    p_category_id: service.categoryId,
    p_slug: service.slug,
    p_name: service.name,
    p_description: service.description,
    p_duration_minutes: service.duration,
    p_prep_minutes: service.prep,
    p_price_fcfa: service.price,
    p_is_active: service.active,
    p_professional_ids: service.professionalIds,
  });
  if (error) {
    logger.error("admin.service.save", { code: error.code, message: error.message });
    finish("error");
  }
  finish("saved");
}
