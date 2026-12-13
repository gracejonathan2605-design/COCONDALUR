import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentProvider, isPaymentConfirmed } from "@/lib/payments";
import { logger } from "@/lib/logger";
import { notifyCustomer } from "@/lib/notifications";
import { formatFcfa } from "@/lib/format";

/**
 * Webhook prestataire. Ne fait jamais confiance au corps reçu : signature vérifiée, puis statut/montant
 * relus auprès du prestataire (verify) avant de marquer la commande payée. Idempotent via payment_events.
 */
export async function POST(req: Request) {
  const provider = getPaymentProvider();
  if (!provider) return NextResponse.json({ error: "Paiement non configuré" }, { status: 503 });

  const raw = await req.text();
  const evt = provider.parseWebhook(raw, req.headers);
  if (!evt) {
    logger.warn("webhook.invalid_signature");
    return NextResponse.json({ error: "Signature invalide" }, { status: 401 });
  }

  const sb = createAdminClient();
  const { data: pay } = await sb.from("payments").select("id,order_id,amount_fcfa,status").eq("provider", provider.name).eq("provider_reference", evt.providerReference).maybeSingle();
  if (!pay) return NextResponse.json({ error: "Transaction inconnue" }, { status: 404 });

  const { error: dup } = await sb.from("payment_events").insert({ payment_id: pay.id, provider: provider.name, event_id: evt.eventId, payload: JSON.parse(raw), signature_valid: true });
  if (dup?.code === "23505") return NextResponse.json({ ok: true, duplicate: true });

  const verified = await provider.verify(evt.providerReference);
  if (verified.status === "succeeded" && !isPaymentConfirmed(verified, pay.amount_fcfa)) {
    logger.error("webhook.amount_mismatch", { payment: pay.id });
    return NextResponse.json({ error: "Montant non conforme" }, { status: 422 });
  }
  const status = verified.status;
  if (status !== "pending") {
    const { error } = await sb.rpc("mark_payment_result", { p_payment: pay.id, p_status: status, p_provider_reference: evt.providerReference });
    if (error) { logger.error("webhook.mark", { error: error.message }); return NextResponse.json({ error: "Erreur" }, { status: 500 }); }
    if (status === "succeeded" && pay.order_id) {
      const { data: order } = await sb.from("orders").select("id,user_id,reference,total_fcfa,contact_email,contact_phone").eq("id", pay.order_id).maybeSingle();
      if (order?.user_id) await notifyCustomer({
        userId: order.user_id, event: "order_paid", entityId: order.id,
        email: order.contact_email, phone: order.contact_phone, subject: `Paiement confirmé · ${order.reference}`,
        message: `Le paiement de votre commande ${order.reference} (${formatFcfa(order.total_fcfa)}) est confirmé. L’équipe prépare la suite de votre commande.`,
      });
    }
  }
  return NextResponse.json({ ok: true });
}
