"use server";

import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getPaymentProvider } from "@/lib/payments";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRoles } from "@/lib/auth";
import { notifyCustomer } from "@/lib/notifications";
import { formatFcfa } from "@/lib/format";

const schema = z.object({
  items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(99) })).min(1),
  delivery: z.enum(["delivery", "pickup"]),
  recipient: z.string().trim().max(100).optional(),
  phone: z.string().trim().min(8).max(20),
  city: z.string().trim().max(80).optional(),
  details: z.string().trim().max(300).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  coupon: z.string().trim().max(40).optional(),
  discoveryVoucher: z.string().trim().max(40).optional(),
  method: z.enum(["mtn_momo", "orange_money", "card"]),
});

export type CheckoutResult =
  | { ok: true; reference: string; totalFcfa: number; paymentRedirect?: string; paymentStarted: boolean; paymentMessage?: string }
  | { ok: false; error: string };

const ERRORS: Record<string, string> = {
  auth_required: "Connectez-vous pour commander.",
  empty_cart: "Votre panier est vide.",
  address_required: "Adresse de livraison incomplète.",
  invalid_coupon: "Code promo invalide ou expiré.",
  invalid_discovery_voucher: "Bon découverte invalide, expiré ou seuil minimum de 30 000 FCFA non atteint.",
  one_benefit_code_at_a_time: "Utilisez un seul code avantage par commande.",
  product_unavailable: "Un produit n’est plus disponible.",
};

/**
 * Crée la commande (prix, stock, remise, livraison recalculés en base), puis une transaction "pending".
 * La commande reste "pending_payment" : seul le webhook/vérification serveur peut la passer à "paid".
 */
export async function placeOrder(input: unknown): Promise<CheckoutResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: "Mode démonstration : Supabase non configuré." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Vérifiez les informations saisies." };
  const v = parsed.data;

  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: ERRORS.auth_required };
  if (!(await getRoles(sb, user.id)).includes("customer")) return { ok: false, error: "La commande est réservée aux comptes clients. Connectez-vous avec votre compte client." };

  const { data: orderId, error } = await sb.rpc("create_order_with_benefits", {
    p_items: v.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
    p_delivery_method: v.delivery, p_recipient: v.recipient ?? "", p_phone: v.phone, p_city: v.city ?? "",
    p_details: v.details ?? "", p_email: v.email || user.email || null, p_coupon: v.coupon || null, p_discovery_voucher: v.discoveryVoucher || null,
  });
  if (error) {
    const key = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (error.message.includes("out_of_stock")) return { ok: false, error: "Stock insuffisant pour un produit." };
    if (!key) logger.error("checkout.create_order", { error: error.message });
    return { ok: false, error: key ? ERRORS[key] : "Commande impossible pour le moment." };
  }

  const provider = getPaymentProvider();
  const { data: order } = await sb.from("orders").select("reference,total_fcfa").eq("id", orderId).single();
  if (order) await notifyCustomer({
    userId: user.id, event: "order_received", entityId: String(orderId), email: v.email || user.email,
    phone: v.phone, name: v.recipient || user.user_metadata?.full_name, subject: `Commande ${order.reference} reçue`,
    message: `Nous avons reçu votre commande. Total : ${formatFcfa(order.total_fcfa)}. Le règlement reste en attente de confirmation.`,
  });
  if (!provider || !order) {
    // Commande enregistrée mais non payable : aucun paiement n'est simulé.
    return { ok: true, reference: order?.reference ?? "", totalFcfa: order?.total_fcfa ?? 0, paymentStarted: false };
  }

  const { data: pay, error: payErr } = await sb.rpc("create_payment_for_order", { p_order: orderId, p_provider: provider.name, p_method: v.method });
  const row = Array.isArray(pay) ? pay[0] : pay;
  if (payErr || !row) {
    logger.error("checkout.create_payment", { error: payErr?.message });
    return { ok: true, reference: order.reference, totalFcfa: order.total_fcfa, paymentStarted: false, paymentMessage: "Le paiement n’a pas pu démarrer. Votre commande est conservée en attente de paiement ; l’équipe pourra vous aider à finaliser." };
  }
  try {
    const res = await provider.initiate({ reference: row.reference, amountFcfa: row.amount_fcfa, method: v.method, phone: v.phone, description: `Commande ${order.reference}` });
    const { error: updateError } = await createAdminClient().from("payments").update({ provider_reference: res.providerReference }).eq("id", row.payment_id);
    if (updateError) logger.error("checkout.payment_reference", { error: updateError.message });
    return { ok: true, reference: order.reference, totalFcfa: order.total_fcfa, paymentRedirect: res.redirectUrl, paymentStarted: true };
  } catch (e) {
    logger.error("checkout.initiate", { error: String(e) });
    return { ok: true, reference: order.reference, totalFcfa: order.total_fcfa, paymentStarted: false, paymentMessage: "Le prestataire est momentanément indisponible. Votre commande reste en attente de paiement ; l’équipe pourra vous aider à finaliser." };
  }
}
