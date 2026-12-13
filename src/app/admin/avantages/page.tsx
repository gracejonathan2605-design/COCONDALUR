import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateFr, formatFcfa } from "@/lib/format";
import { disableBenefit, issueDiscoveryVoucher, issueGiftCard, redeemGiftCard } from "./actions";

export const metadata: Metadata = { title: "Avantages clients", robots: { index: false } };
const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";
const card = "rounded-2xl border border-gold-300/60 bg-white p-4";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff(["direction"]);
  const [params, admin] = await Promise.all([searchParams, Promise.resolve(createAdminClient())]);
  const [{ data: vouchers }, { data: gifts }, { data: profiles }, { data: transactions }, { data: rewards }] = await Promise.all([
    admin.from("discovery_vouchers").select("id,code,value_fcfa,min_purchase_fcfa,status,valid_until,issued_to,used_order_id,used_appointment_id").order("created_at", { ascending: false }).limit(100),
    admin.from("gift_cards").select("id,code,initial_amount_fcfa,balance_fcfa,status,expires_at,issued_to").order("created_at", { ascending: false }).limit(100),
    admin.from("profiles").select("id,full_name").order("full_name").limit(500),
    admin.from("gift_card_transactions").select("id,gift_card_id,amount_fcfa,order_id,appointment_id,created_at,gift_card:gift_cards(code)").order("created_at", { ascending: false }).limit(30),
    admin.from("coupons").select("id,code,discount_percent,is_active,used_count,max_uses,ends_at,issued_to").eq("activity", "center").order("created_at", { ascending: false }).limit(100),
  ]);
  const people = profiles ?? [];
  const ownerSelect = <label className="block text-sm">Attribuer au compte (facultatif)<select className={field} name="userId" defaultValue=""><option value="">Code non attribué</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name || "Client"} · {p.id.slice(0, 8)}</option>)}</select></label>;
  const statusMessages: Record<string, string> = { error: "Action impossible. Vérifiez les champs et les droits de direction.", "voucher-created": "Bon découverte émis : 5 000 FCFA, seuil 30 000 FCFA, validité 60 jours.", "gift-created": "Carte cadeau créée.", redeemed: "Utilisation de la carte cadeau enregistrée.", disabled: "Avantage désactivé." };

  return <PageShell title="Avantages clients" subtitle="Émettez et suivez les bons découverte, les cartes cadeaux et leurs utilisations.">
    <nav className="flex flex-wrap gap-2 text-sm"><Link href="/admin" className="rounded-full bg-blush-100 px-4 py-2">Tableau de bord</Link><Link href="/compte" className="rounded-full bg-blush-100 px-4 py-2">Espace client</Link></nav>
    {params.status && <p role="status" className="rounded-xl bg-forest-50 p-3 text-sm text-forest-900">{statusMessages[params.status] ?? "Action terminée."}</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={card}><h2 className="text-xl font-semibold">Émettre un bon découverte</h2><p className="mb-3 text-sm">5 000 FCFA dès 30 000 FCFA d’achat ou de soin, valable 60 jours.</p>
        <form action={issueDiscoveryVoucher} className="space-y-3">{ownerSelect}<button className="min-h-11 rounded-full bg-forest-700 px-5 text-ivory">Créer un code</button></form>
      </section>
      <section className={card}><h2 className="text-xl font-semibold">Émettre une carte cadeau</h2><form action={issueGiftCard} className="mt-3 space-y-3">
        <label className="block text-sm">Valeur (FCFA)<input className={field} type="number" name="amount" min="1000" max="5000000" step="500" required /></label>{ownerSelect}
        <label className="block text-sm">Expiration (facultative)<input className={field} type="date" name="expiresAt" /></label>
        <button className="min-h-11 rounded-full bg-forest-700 px-5 text-ivory">Créer la carte</button>
      </form></section>
      <section className={`${card} lg:col-span-2`}><h2 className="text-xl font-semibold">Enregistrer une utilisation cadeau</h2><p className="mb-3 text-sm">Le solde et le journal sont mis à jour en une seule transaction. Renseignez la référence du rendez-vous ou de la commande.</p>
        <form action={redeemGiftCard} className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Code carte<input className={field} name="code" minLength={5} maxLength={40} required /></label><label className="text-sm">Montant utilisé (FCFA)<input className={field} name="amount" type="number" min="1" step="1" required /></label><label className="text-sm">ID commande<input className={field} name="orderId" /></label><label className="text-sm">ID rendez-vous<input className={field} name="appointmentId" /></label><button className="min-h-11 rounded-full bg-gold-600 px-5 text-white sm:col-span-2">Valider l’utilisation</button></form>
      </section>
    </div>
    <section className={card}><h2 className="text-xl font-semibold">Bons découverte</h2><ul className="mt-3 space-y-2 text-sm">{(vouchers ?? []).map((v) => <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-300/40 p-3"><span><strong>{v.code}</strong> · {formatFcfa(v.value_fcfa)} · min. {formatFcfa(v.min_purchase_fcfa)} · {v.status}{v.valid_until ? ` · expire le ${formatDateFr(v.valid_until)}` : ""}{v.used_order_id ? ` · commande ${v.used_order_id}` : v.used_appointment_id ? ` · rendez-vous ${v.used_appointment_id}` : ""}</span>{v.status === "available" && <form action={disableBenefit}><input type="hidden" name="kind" value="voucher" /><input type="hidden" name="id" value={v.id} /><button className="underline">Désactiver</button></form>}</li>)}{!vouchers?.length && <li>Aucun bon émis.</li>}</ul></section>
    <section className={card}><h2 className="text-xl font-semibold">Cartes cadeaux</h2><ul className="mt-3 space-y-2 text-sm">{(gifts ?? []).map((g) => <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-300/40 p-3"><span><strong>{g.code}</strong> · {formatFcfa(g.balance_fcfa)} / {formatFcfa(g.initial_amount_fcfa)} · {g.status}{g.expires_at ? ` · expire le ${formatDateFr(g.expires_at)}` : ""}</span>{g.status === "available" && <form action={disableBenefit}><input type="hidden" name="kind" value="gift" /><input type="hidden" name="id" value={g.id} /><button className="underline">Désactiver</button></form>}</li>)}{!gifts?.length && <li>Aucune carte cadeau émise.</li>}</ul></section>
    <section className={card}><h2 className="text-xl font-semibold">Codes fidélité (-20 %)</h2><ul className="mt-3 space-y-2 text-sm">{(rewards ?? []).map((reward) => <li key={reward.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-300/40 p-3"><span><strong>{reward.code}</strong> · {reward.used_count}/{reward.max_uses ?? "∞"} utilisation · {reward.is_active ? "actif" : "désactivé"}{reward.issued_to ? ` · compte ${reward.issued_to}` : ""}</span>{reward.is_active && <form action={disableBenefit}><input type="hidden" name="kind" value="loyalty" /><input type="hidden" name="id" value={reward.id} /><button className="underline">Désactiver</button></form>}</li>)}{!rewards?.length && <li>Aucun code de fidélité émis.</li>}</ul><p className="mt-2 text-xs">Un code est émis automatiquement après 10 rendez-vous terminés.</p></section>
    <section className={card}><h2 className="text-xl font-semibold">Dernières utilisations cadeaux</h2><ul className="mt-3 space-y-2 text-sm">{(transactions ?? []).map((tx) => { const gift = Array.isArray(tx.gift_card) ? tx.gift_card[0] : tx.gift_card; return <li key={tx.id} className="rounded-xl border border-gold-300/40 p-3">{gift?.code ?? "Carte cadeau"} · {tx.amount_fcfa < 0 ? "utilisée" : "remboursée"} {formatFcfa(Math.abs(tx.amount_fcfa))} · {tx.order_id ? `commande ${tx.order_id}` : `rendez-vous ${tx.appointment_id}`} · {formatDateFr(tx.created_at)}</li>; })}{!transactions?.length && <li>Aucune utilisation enregistrée.</li>}</ul></section>
  </PageShell>;
}
