import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageShell } from "@/components/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getRoles } from "@/lib/auth";
import { formatDateFr, formatFcfa } from "@/lib/format";
import { CancelButton } from "./cancel-button";
import { setConsent } from "./actions";

export const metadata: Metadata = { title: "Mon espace", robots: { index: false } };

export default async function Page() {
  if (!isSupabaseConfigured()) redirect("/connexion");
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/connexion");
  const roles = await getRoles(sb, user.id);
  if (!roles.includes("customer")) redirect("/equipe/connexion");

  const [profile, orders, appts, loyalty, consents] = await Promise.all([
    sb.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    sb.from("orders").select("id,reference,status,total_fcfa,created_at").order("created_at", { ascending: false }).limit(10),
    sb.from("appointments").select("id,status,during,price_fcfa,services(name)").order("created_at", { ascending: false }).limit(10),
    sb.from("loyalty_accounts").select("card_number,points").maybeSingle(),
    sb.from("customer_consents").select("kind,granted,created_at").order("created_at", { ascending: false }),
  ]);

  return (
    <PageShell title={`Bonjour ${profile.data?.full_name ?? ""}`.trim()}>
      <form action="/deconnexion" method="post"><button className="min-h-10 rounded-full border border-forest-700 px-4 text-sm text-forest-800">Se déconnecter</button></form>
      <section><h2 className="text-2xl font-semibold text-forest-800">Mes commandes</h2>
        {orders.data?.length ? <ul className="mt-2 space-y-2">{orders.data.map((o) => <li key={o.id} className="rounded-xl border border-gold-300/60 bg-white p-3 text-sm">{o.reference} · {o.status} · {formatFcfa(o.total_fcfa)}</li>)}</ul> : <p className="text-sm">Aucune commande.</p>}
      </section>
      <section><h2 className="text-2xl font-semibold text-forest-800">Mes rendez-vous</h2>
        {appts.data?.length ? <ul className="mt-2 space-y-2">{appts.data.map((a) => {
          const start = String(a.during).match(/"?([^",]+)/)?.[1]?.replace("[", "");
          return <li key={a.id} className="rounded-xl border border-gold-300/60 bg-white p-3 text-sm">{(a.services as unknown as { name: string } | null)?.name} · {a.status}{start ? ` · ${formatDateFr(start)}` : ""}
            {["pending", "confirmed"].includes(a.status) && <CancelButton id={a.id} />}</li>;
        })}</ul> : <p className="text-sm">Aucun rendez-vous.</p>}
      </section>
      <section><h2 className="text-2xl font-semibold text-forest-800">Notifications</h2>
        <p className="text-sm">Consentement préalable requis. L’envoi e-mail / WhatsApp n’est pas encore relié à un fournisseur : vos préférences sont enregistrées mais aucun message n’est envoyé pour l’instant.</p>
        <ul className="mt-2 space-y-2">
          {(["email", "whatsapp", "marketing"] as const).map((k) => {
            const granted = consents.data?.find((c) => c.kind === k)?.granted ?? false;
            return (
              <li key={k} className="flex items-center justify-between rounded-xl border border-gold-300/60 bg-white p-3 text-sm">
                <span>{{ email: "E-mail", whatsapp: "WhatsApp", marketing: "Offres et actualités" }[k]} : {granted ? "accepté" : "non accepté"}</span>
                <form action={setConsent}><input type="hidden" name="kind" value={k} /><input type="hidden" name="granted" value={String(!granted)} />
                  <button className="min-h-10 rounded-full bg-forest-700 px-4 text-xs text-ivory">{granted ? "Retirer" : "Accepter"}</button></form>
              </li>
            );
          })}
        </ul>
      </section>
      <section><h2 className="text-2xl font-semibold text-forest-800">Fidélité</h2>
        <p className="text-sm">{loyalty.data ? `Carte ${loyalty.data.card_number} · ${loyalty.data.points} point(s). Les règles d’avantages sont définies par la direction.` : "Carte non disponible."}</p>
      </section>
    </PageShell>
  );
}
