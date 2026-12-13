"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useCart } from "@/components/cart-context";
import { formatFcfa } from "@/lib/format";
import { SITE } from "@/lib/site";
import { placeOrder, type CheckoutResult } from "./actions";

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";

export function CheckoutForm({ paymentsEnabled }: { paymentsEnabled: boolean }) {
  const { lines, subtotal, clear } = useCart();
  const [f, setF] = useState({ delivery: "delivery" as "delivery" | "pickup", recipient: "", phone: "", city: "", details: "", email: "", coupon: "", discoveryVoucher: "", method: "mtn_momo" as "mtn_momo" | "orange_money" | "card" });
  const [res, setRes] = useState<CheckoutResult | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  if (res?.ok) {
    return (
      <div role="status" aria-live="polite" className="checkout-result">
        <span className="checkout-result__eyebrow">Merci pour votre confiance</span>
        <p className="checkout-result__title">Commande enregistrée</p>
        <p className="font-semibold text-forest-800">{res.reference ? `Référence ${res.reference} · ` : ""}{formatFcfa(res.totalFcfa)}</p>
        {res.paymentStarted ? <p className="text-sm">Le paiement est en attente de confirmation par le prestataire. La commande sera marquée « payée » uniquement après vérification.</p>
          : <p className="text-sm">Aucun paiement n’a été effectué. La commande reste en attente de paiement ; contactez l’équipe pour convenir du règlement.</p>}
        {res.paymentMessage && <p className="text-sm">{res.paymentMessage}</p>}
        {res.paymentRedirect && <a className="underline" href={res.paymentRedirect}>Poursuivre le paiement</a>}
        <div className="checkout-result__actions">
          <Link className="button-link button-link--outline" href="/compte">Voir mon espace client</Link>
          {!res.paymentStarted && <a className="button-link button-link--primary" href={SITE.whatsapp} target="_blank" rel="noreferrer">Contacter l’équipe</a>}
        </div>
      </div>
    );
  }
  if (lines.length === 0) return <p>Votre panier est vide.</p>;

  return (
    <form className="checkout-form max-w-lg space-y-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await placeOrder({ ...f, items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })) });
        if (r.ok) clear();
        setRes(r);
      });
    }}>
      <p className="text-sm">Sous-total indicatif : <strong>{formatFcfa(subtotal)}</strong> (total définitif calculé par le serveur)</p>
      <label className="block text-sm">Mode de réception<select className={field} value={f.delivery} onChange={set("delivery")}>
        <option value="delivery">Livraison</option><option value="pickup">Retrait en boutique</option>
      </select></label>
      {f.delivery === "delivery" && (<>
        <label className="block text-sm">Nom du destinataire<input className={field} autoComplete="name" maxLength={100} required value={f.recipient} onChange={set("recipient")} /></label>
        <label className="block text-sm">Ville<input className={field} autoComplete="address-level2" maxLength={80} required value={f.city} onChange={set("city")} /></label>
        <label className="block text-sm">Quartier et précisions<textarea className={`${field} min-h-20 py-2`} autoComplete="street-address" maxLength={300} value={f.details} onChange={set("details")} /></label>
      </>)}
      <label className="block text-sm">Téléphone<input className={field} type="tel" autoComplete="tel" inputMode="tel" minLength={8} maxLength={20} required value={f.phone} onChange={set("phone")} /></label>
      <label className="block text-sm">E-mail (facultatif)<input className={field} type="email" autoComplete="email" maxLength={254} value={f.email} onChange={set("email")} /></label>
      <label className="block text-sm">Code promo<input className={field} autoComplete="off" maxLength={40} value={f.coupon} onChange={set("coupon")} /></label>
      <label className="block text-sm">Bon découverte de 5 000 FCFA<input className={field} autoComplete="off" maxLength={40} value={f.discoveryVoucher} onChange={set("discoveryVoucher")} /><span className="text-xs text-forest-700/70">Valable 60 jours dès émission, dès 30 000 FCFA d’achat. Un seul code avantage par commande.</span></label>
      <label className="block text-sm">Moyen de paiement<select className={field} value={f.method} onChange={set("method")} disabled={!paymentsEnabled}>
        <option value="mtn_momo">MTN Mobile Money</option><option value="orange_money">Orange Money</option><option value="card">Carte</option>
      </select></label>
      {!paymentsEnabled && <p className="rounded-xl bg-blush-50 p-3 text-sm">Le paiement en ligne n’est pas configuré. La commande restera en attente de paiement.</p>}
      <button disabled={pending} aria-busy={pending} className="checkout-form__submit">{pending ? "Envoi…" : "Valider la commande"}</button>
      {res && !res.ok && <p role="alert" className="text-sm text-red-800">{res.error}</p>}
    </form>
  );
}
