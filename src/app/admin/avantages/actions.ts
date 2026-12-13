"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const idOrEmpty = z.union([z.string().uuid(), z.literal("")]);
const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const finish = (status: string): never => { revalidatePath("/admin/avantages"); revalidatePath("/compte"); redirect(`/admin/avantages?status=${status}`); };
const newCode = (prefix: string) => `${prefix}-${crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;

export async function issueDiscoveryVoucher(form: FormData) {
  await requireStaff(["direction"]);
  const owner = idOrEmpty.safeParse(value(form, "userId"));
  if (!owner.success) finish("error");
  const validUntil = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await createAdminClient().from("discovery_vouchers").insert({
    code: newCode("CDA5K"), value_fcfa: 5000, min_purchase_fcfa: 30000, activity: "any",
    conditions: "Bon valable sur le prochain achat ou soin de 30 000 FCFA minimum. Valide 60 jours après émission.",
    valid_from: new Date().toISOString(), valid_until: validUntil, issued_to: owner.data || null,
  });
  finish(error ? "error" : "voucher-created");
}

export async function issueGiftCard(form: FormData) {
  await requireStaff(["direction"]);
  const amount = z.coerce.number().int().min(1000).max(5_000_000).safeParse(value(form, "amount"));
  const owner = idOrEmpty.safeParse(value(form, "userId"));
  const expires = value(form, "expiresAt");
  if (!amount.success || !owner.success || (expires && Number.isNaN(Date.parse(expires)))) finish("error");
  const { error } = await createAdminClient().from("gift_cards").insert({
    code: newCode("CDA-CADEAU"), initial_amount_fcfa: amount.data, balance_fcfa: amount.data,
    issued_to: owner.data || null, expires_at: expires ? new Date(`${expires}T23:59:59+01:00`).toISOString() : null,
  });
  finish(error ? "error" : "gift-created");
}

export async function redeemGiftCard(form: FormData) {
  const { sb } = await requireStaff(["direction"]);
  const amount = z.coerce.number().int().min(1).max(5_000_000).safeParse(value(form, "amount"));
  const code = z.string().trim().min(5).max(40).safeParse(value(form, "code"));
  const orderId = idOrEmpty.safeParse(value(form, "orderId"));
  const appointmentId = idOrEmpty.safeParse(value(form, "appointmentId"));
  if (!amount.success || !code.success || !orderId.success || !appointmentId.success || Boolean(orderId.data) === Boolean(appointmentId.data)) finish("error");
  const { error } = await sb.rpc("admin_redeem_gift_card", {
    p_code: code.data, p_amount: amount.data, p_order: orderId.data || null, p_appointment: appointmentId.data || null,
  });
  finish(error ? "error" : "redeemed");
}

export async function disableBenefit(form: FormData) {
  await requireStaff(["direction"]);
  const kind = z.enum(["voucher", "gift", "loyalty"] as const).safeParse(value(form, "kind"));
  const id = z.string().uuid().safeParse(value(form, "id"));
  if (!kind.success || !id.success) finish("error");
  const admin = createAdminClient();
  const { error } = kind.data === "loyalty"
    ? await admin.from("coupons").update({ is_active: false }).eq("id", id.data).eq("is_active", true)
    : await admin.from(kind.data === "voucher" ? "discovery_vouchers" : "gift_cards").update({ status: "disabled" }).eq("id", id.data).eq("status", "available");
  finish(error ? "error" : "disabled");
}
