"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { logger } from "@/lib/logger";

const productSchema = z.object({
  id: z.string().uuid().nullable(),
  categoryId: z.string().uuid(),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().max(100),
  description: z.string().trim().max(1200),
  price: z.coerce.number().int().min(0).max(100_000_000),
  active: z.boolean(),
  featured: z.boolean(),
  isNew: z.boolean(),
  initialQuantity: z.coerce.number().int().min(0).max(1_000_000),
  lowStockThreshold: z.coerce.number().int().min(0).max(1_000_000),
});

function checked(form: FormData, key: string) {
  return form.get(key) === "on";
}

function formValue(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function finish(status: "saved" | "stock" | "error"): never {
  revalidatePath("/admin/produits");
  revalidatePath("/parapharmacie");
  revalidatePath("/");
  redirect(`/admin/produits?status=${status}`);
}

export async function saveProduct(form: FormData) {
  const { sb, roles } = await requireStaff(["pharmacy_manager"]);
  const id = formValue(form, "id");
  const parsed = productSchema.safeParse({
    id: id || null,
    categoryId: formValue(form, "categoryId"),
    slug: formValue(form, "slug"),
    name: formValue(form, "name"),
    brand: formValue(form, "brand"),
    description: formValue(form, "description"),
    price: formValue(form, "price"),
    active: checked(form, "active"),
    featured: checked(form, "featured"),
    isNew: checked(form, "isNew"),
    initialQuantity: formValue(form, "initialQuantity") || "0",
    lowStockThreshold: formValue(form, "lowStockThreshold") || "5",
  });
  if (!parsed.success) finish("error");
  const p = parsed.data;
  if (!p.id && !roles.includes("super_admin") && !roles.includes("pharmacy_manager")) finish("error");
  const { error } = await sb.rpc("admin_save_product", {
    p_id: p.id,
    p_category_id: p.categoryId,
    p_slug: p.slug,
    p_name: p.name,
    p_brand: p.brand,
    p_description: p.description,
    p_price_fcfa: p.price,
    p_is_active: p.active,
    p_is_featured: p.featured,
    p_is_new: p.isNew,
    p_initial_quantity: p.initialQuantity,
    p_low_stock_threshold: p.lowStockThreshold,
  });
  if (error) {
    logger.error("admin.product.save", { code: error.code, message: error.message });
    finish("error");
  }
  finish("saved");
}

const stockSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().int().min(0).max(1_000_000),
  threshold: z.coerce.number().int().min(0).max(1_000_000),
});

export async function saveStock(form: FormData) {
  const { sb } = await requireStaff(["pharmacy_manager", "stock_manager"]);
  const parsed = stockSchema.safeParse({
    productId: formValue(form, "productId"),
    quantity: formValue(form, "quantity"),
    threshold: formValue(form, "threshold"),
  });
  if (!parsed.success) finish("error");
  const { error } = await sb.from("inventory").upsert({
    product_id: parsed.data.productId,
    quantity: parsed.data.quantity,
    low_stock_threshold: parsed.data.threshold,
  });
  if (error) {
    logger.error("admin.stock.save", { code: error.code, message: error.message });
    finish("error");
  }
  finish("stock");
}
