import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageShell } from "@/components/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getRoles } from "@/lib/auth";
import { formatDateFr, formatFcfa } from "@/lib/format";
import { SITE } from "@/lib/site";
import { CancelButton } from "./cancel-button";
import { RescheduleButton } from "./reschedule-button";
import { setConsent } from "./actions";

export const metadata: Metadata = { title: "Mon espace", robots: { index: false } };
const orderLabels: Record<string, string> = { pending_payment: "En attente de paiement", paid: "Payée", preparing: "En préparation", ready: "Prête", shipped: "Expédiée", delivered: "Livrée", cancelled: "Annulée", payment_failed: "Paiement échoué" };
const appointmentLabels: Record<string, string> = { pending: "En attente de confirmation", confirmed: "Confirmé", cancelled: "Annulé", completed: "Terminé", no_show: "Absence notée", expired: "Expiré" };
const historyLabels: Record<string, string> = { ...orderLabels, ...appointmentLabels, hold: "Créneau réservé" };
const card = "rounded-2xl border border-gold-300/60 bg-white p-4";

function startOfRange(value: unknown): string | null {
  const raw = String(value ?? "").replace(/^[[(]/, "").split(",")[0].replaceAll('"', "").trim();
  return Number.isNaN(new Date(raw).getTime()) ? null : raw;
}
function relationName(value: { name?: string } | { name?: string }[] | null) { return (Array.isArray(value) ? value[0] : value)?.name ?? "Prestation"; }
function dateTime(value: string) { return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" }).format(new Date(value)); }

export default async function Page() {
  if (!isSupabaseConfigured()) redirect("/connexion");
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/connexion");
  const roles = await getRoles(sb, user.id);
  if (!roles.includes("customer")) redirect("/equipe/connexion");

  const [profile, orders, appts, loyalty, consents, vouchers, giftCards, notifications, loyaltyRewards] = await Promise.all([
    sb.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    sb.from("orders").select("id,reference,status,total_fcfa,created_at,items:order_items(product_name,unit_price_fcfa,quantity),history:order_status_history(old_status,new_status,created_at)").order("created_at", { ascending: false }).limit(10),
    sb.from("appointments").select("id,status,during,price_fcfa,participant_count,service_id,professional_id,service:services(name,kind),history:appointment_status_history(old_status,new_status,created_at),changes:appointment_reschedule_history(old_during,new_during,changed_at)").is("deleted_at", null).order("created_at", { ascending: false }).limit(20),
    sb.from("loyalty_accounts").select("card_number,points,completed_treatments").maybeSingle(),
    sb.from("customer_consents").select("kind,granted,created_at").order("created_at", { ascending: false }),
    sb.from("discovery_vouchers").select("id,code,value_fcfa,min_purchase_fcfa,status,valid_until,activity,conditions").eq("issued_to", user.id).order("created_at", { ascending: false }),
    sb.from("gift_cards").select("id,code,initial_amount_fcfa,balance_fcfa,status,expires_at").eq("issued_to", user.id).order("created_at", { ascending: false }),
    sb.from("notifications").select("id,title,body,created_at").order("created_at", { ascending: false }).limit(10),
    sb.rpc("get_my_loyalty_rewards"),
  ]);

  // eslint-disable-next-line react-hooks/purity -- composant serveur, exécuté une fois par requête
  const now = Date.now();
  const upcoming = (appts.data ?? []).filter((a) => ["pending", "confirmed"].includes(a.status) && new Date(startOfRange(a.during) ?? 0).getTime() >= now);
  const past = (appts.data ?? []).filter((a) => !upcoming.some((next) => next.id === a.id));
  const consentKeys = ["email", "whatsapp", "marketing"] as const;

  const greetingName = (profile.data?.full_name ?? String(user.user_metadata?.full_name ?? "")).trim().split(/\s+/)[0];
  return <PageShell title={`Bonjour ${greetingName || "à vous"}`} subtitle="Retrouvez vos achats, rendez-vous, avantages et messages au même endroit.">
    <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/contact" className="min-h-10 rounded-full bg-gold-500 px-4 py-2 text-sm font-semibold text-white">Besoin d’aide ?</Link><form action="/deconnexion" method="post"><button className="min-h-10 rounded-full border border-forest-700 px-4 text-sm text-forest-800">Se déconnecter</button></form></div>

    <section className={card}><h2 className="text-2xl font-semibold text-forest-800">Mes prochaines réservations</h2>
      {upcoming.length ? <ul className="mt-3 space-y-3">{upcoming.map((a) => {
        const start = startOfRange(a.during);
        return <li key={a.id} className="rounded-xl border border-gold-300/50 p-3">
          <div className="flex flex-wrap justify-between gap-2"><strong>{relationName(a.service)}</strong><span className="text-sm">{appointmentLabels[a.status] ?? a.status}</span></div>
          <p className="mt-1 text-sm">{start ? dateTime(start) : "Horaire à confirmer"} · {formatFcfa(a.price_fcfa)}{a.participant_count > 1 ? ` · ${a.participant_count} personnes` : ""}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2"><CancelButton id={a.id} /><RescheduleButton id={a.id} serviceId={a.service_id} professionalId={a.professional_id} participantCount={a.participant_count ?? 1} leadHours={((Array.isArray(a.service) ? a.service[0] : a.service)?.kind ?? "aesthetic") === "aesthetic" ? 3 : 24} /></div>
          {Array.isArray(a.history) && a.history.length > 0 && <ol className="mt-3 border-l border-gold-400 pl-3 text-xs text-forest-700">{[...a.history].sort((x,y) => Date.parse(x.created_at)-Date.parse(y.created_at)).map((h,i) => <li key={`${h.created_at}-${i}`}>{dateTime(h.created_at)} · {historyLabels[h.new_status] ?? h.new_status}</li>)}</ol>}
          {Array.isArray(a.changes) && a.changes.map((change,i) => <p key={i} className="mt-1 text-xs text-forest-700">Horaire déplacé le {dateTime(change.changed_at)}.</p>)}
        </li>;
      })}</ul> : <p className="mt-2 text-sm">Aucun rendez-vous à venir. <Link className="font-semibold underline" href="/reserver">Découvrir les soins et réserver</Link></p>}
    </section>

    <section className={card}><h2 className="text-2xl font-semibold text-forest-800">Mes commandes</h2>
      {orders.data?.length ? <ul className="mt-3 space-y-3">{orders.data.map((o) => <li key={o.id} className="rounded-xl border border-gold-300/50 p-3">
        <div className="flex flex-wrap justify-between gap-2"><strong>{o.reference}</strong><span>{orderLabels[o.status] ?? o.status} · {formatFcfa(o.total_fcfa)}</span></div>
        <p className="mt-1 text-xs text-forest-700">Créée le {dateTime(o.created_at)}</p>
        {Array.isArray(o.items) && <ul className="mt-2 space-y-1 text-sm">{o.items.map((item,i) => <li key={`${item.product_name}-${i}`}>{item.quantity} × {item.product_name} · {formatFcfa(item.unit_price_fcfa)} l’unité</li>)}</ul>}
        {Array.isArray(o.history) && o.history.length > 0 && <ol className="mt-3 space-y-1 border-l border-gold-400 pl-3 text-xs text-forest-700">{[...o.history].sort((x,y) => Date.parse(x.created_at)-Date.parse(y.created_at)).map((h,i) => <li key={`${h.created_at}-${i}`}>{dateTime(h.created_at)} · {historyLabels[h.new_status] ?? h.new_status}</li>)}</ol>}
      </li>)}</ul> : <p className="mt-2 text-sm">Aucune commande.</p>}
    </section>

    <section className={card}><h2 className="text-2xl font-semibold text-forest-800">Historique des rendez-vous</h2>
      {past.length ? <ul className="mt-3 space-y-2">{past.map((a) => { const start = startOfRange(a.during); return <li key={a.id} className="rounded-xl border border-gold-300/40 p-3 text-sm"><strong>{relationName(a.service)}</strong> · {appointmentLabels[a.status] ?? a.status}{start ? ` · ${dateTime(start)}` : ""} · {formatFcfa(a.price_fcfa)}
        {Array.isArray(a.history) && a.history.length > 0 && <ol className="mt-2 space-y-1 border-l border-gold-400 pl-3 text-xs">{[...a.history].sort((x,y) => Date.parse(x.created_at)-Date.parse(y.created_at)).map((h,i) => <li key={`${h.created_at}-${i}`}>{dateTime(h.created_at)} · {historyLabels[h.new_status] ?? h.new_status}</li>)}</ol>}
      </li>; })}</ul> : <p className="mt-2 text-sm">Aucun rendez-vous passé.</p>}
    </section>

    <section className={card}><h2 className="text-2xl font-semibold text-forest-800">Mes avantages</h2>
      <p className="mt-2 text-sm">{loyalty.data ? `Carte ${loyalty.data.card_number} · ${loyalty.data.points} point(s) · ${loyalty.data.completed_treatments ?? 0} soin(s) réalisé(s) sur 10 pour le prochain avantage.` : "Votre carte fidélité sera activée dès votre premier rendez-vous."}</p>
      {loyaltyRewards.data?.length ? <div className="mt-3 rounded-xl border border-gold-400 bg-gold-50 p-3 text-sm"><h3 className="font-semibold">Récompense de fidélité disponible</h3><ul>{loyaltyRewards.data.map((reward: { code: string; ends_at: string | null }) => <li key={reward.code}>Code <strong>{reward.code}</strong> · -20 % sur votre prochain soin{reward.ends_at ? ` jusqu’au ${formatDateFr(reward.ends_at)}` : ""}. Saisissez-le à la réservation.</li>)}</ul></div> : null}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div><h3 className="font-semibold">Bons découverte</h3>{vouchers.data?.length ? <ul className="mt-2 space-y-2 text-sm">{vouchers.data.map((v) => <li key={v.id} className="rounded-xl bg-blush-50 p-3"><strong>{v.code}</strong> · {formatFcfa(v.value_fcfa)} dès {formatFcfa(v.min_purchase_fcfa)} · {v.status}{v.valid_until ? ` · expire le ${formatDateFr(v.valid_until)}` : ""}<p className="text-xs">Valable sur un achat ou soin admissible. Utilisez le code au panier ou à la réservation.</p></li>)}</ul> : <p className="mt-1 text-sm">Aucun bon disponible.</p>}</div>
        <div><h3 className="font-semibold">Cartes cadeaux</h3>{giftCards.data?.length ? <ul className="mt-2 space-y-2 text-sm">{giftCards.data.map((g) => <li key={g.id} className="rounded-xl bg-blush-50 p-3"><strong>{g.code}</strong> · solde {formatFcfa(g.balance_fcfa)} / {formatFcfa(g.initial_amount_fcfa)} · {g.status}{g.expires_at ? ` · expire le ${formatDateFr(g.expires_at)}` : ""}<p className="text-xs">Présentez le code à l’accueil ; chaque utilisation est tracée dans le solde.</p></li>)}</ul> : <p className="mt-1 text-sm">Aucune carte cadeau associée.</p>}</div>
      </div>
    </section>

    <section className={card}><h2 className="text-2xl font-semibold text-forest-800">Messages et rappels</h2>
      {notifications.data?.length ? <ul className="mt-2 space-y-2">{notifications.data.map((n) => <li key={n.id} className="rounded-xl bg-blush-50 p-3 text-sm"><strong>{n.title}</strong><p>{n.body}</p><time className="text-xs text-forest-700">{dateTime(n.created_at)}</time></li>)}</ul> : <p className="mt-1 text-sm">Vos confirmations et rappels s’afficheront ici.</p>}
      <p className="mt-3 text-xs text-forest-700">Les confirmations et rappels sont envoyés uniquement sur les canaux que vous avez acceptés et que COCON d’ALUR a configurés. Aucun message ne contient d’information de santé.</p>
      <ul className="mt-3 space-y-2">{consentKeys.map((kind) => {
        const latest = consents.data?.find((c) => c.kind === kind);
        const granted = latest?.granted ?? false;
        return <li key={kind} className="flex items-center justify-between gap-2 rounded-xl border border-gold-300/40 p-3 text-sm"><span>{{ email: "E-mail", whatsapp: "WhatsApp", marketing: "Offres et actualités" }[kind]} : {granted ? "accepté" : "non accepté"}</span><form action={setConsent}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="granted" value={String(!granted)} /><button className="min-h-10 rounded-full bg-forest-700 px-4 text-xs text-ivory">{granted ? "Retirer" : "Accepter"}</button></form></li>;
      })}</ul>
    </section>
    <section className={`${card} flex flex-wrap items-center justify-between gap-4`}><div><h2 className="text-xl font-semibold text-forest-800">Une question ?</h2><p className="text-sm">Notre équipe est disponible pour vous aider avec une commande ou une réservation.</p></div><div className="flex flex-wrap gap-2"><a className="min-h-11 rounded-full bg-forest-700 px-4 py-3 text-sm text-white" href={SITE.whatsapp} target="_blank" rel="noreferrer">Écrire sur WhatsApp</a><a className="min-h-11 rounded-full border border-forest-700 px-4 py-3 text-sm text-forest-800" href={`mailto:${SITE.email}`}>Envoyer un e-mail</a></div></section>
  </PageShell>;
}
