import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";
import { ADMIN_ROLES, requireStaff } from "@/lib/auth";
import { formatFcfa } from "@/lib/format";
import { periodRange } from "@/lib/period";

export const metadata: Metadata = { title: "Back-office", robots: { index: false } };

type Stats = {
  revenue_shop_fcfa: number; revenue_center_fcfa: number; orders_count: number; orders_paid_count: number; orders_to_prepare: number;
  pending_payments: number; appointments_count: number; appointments_today: number; cancellations: number; completed: number;
  no_shows: number; low_stock: number; new_customers: number;
  top_products: { name: string; qty: number }[]; top_services: { name: string; qty: number }[];
};

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)} %` : "—");

export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const { sb, roles } = await requireStaff(ADMIN_ROLES);
  const days = [7, 30, 90, 365].includes(Number((await searchParams).jours)) ? Number((await searchParams).jours) : 30;
  const range = periodRange(days);
  const { data, error } = await sb.rpc("dashboard_stats", { p_from: range.from, p_to: range.to });
  const s = data as Stats | null;
  const card = "rounded-2xl border border-gold-300/60 bg-white p-4";

  return (
    <PageShell title="Tableau de bord" subtitle={`Données réelles, ${days} derniers jours. Un compte sans données affiche zéro, jamais de valeurs fictives.`}>
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Période">
        {[7, 30, 90, 365].map((d) => <Link key={d} href={`/admin?jours=${d}`} className={`rounded-full px-4 py-2 ${d === days ? "bg-forest-700 text-ivory" : "bg-blush-100"}`}>{d} j</Link>)}
        <Link href="/admin/commandes" className="rounded-full bg-gold-500 px-4 py-2 text-white">Commandes</Link>
        <Link href="/admin/rendez-vous" className="rounded-full bg-gold-500 px-4 py-2 text-white">Rendez-vous</Link>
        <Link href="/admin/produits" className="rounded-full bg-gold-500 px-4 py-2 text-white">Produits &amp; stock</Link>
        <Link href="/admin/prestations" className="rounded-full bg-gold-500 px-4 py-2 text-white">Prestations</Link>
        <Link href="/admin/planning" className="rounded-full bg-gold-500 px-4 py-2 text-white">Horaires</Link>
        {(roles.includes("super_admin") || roles.includes("direction")) && <Link href="/admin/avantages" className="rounded-full bg-gold-500 px-4 py-2 text-white">Avantages clients</Link>}
      </nav>
      {error || !s ? <p role="alert">Accès refusé ou base non migrée ({error?.message ?? "pas de données"}).</p> : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className={card}><p className="text-xs">CA parapharmacie</p><p className="text-xl font-semibold">{formatFcfa(s.revenue_shop_fcfa)}</p></div>
            <div className={card}><p className="text-xs">CA centre (soins réalisés)</p><p className="text-xl font-semibold">{formatFcfa(s.revenue_center_fcfa)}</p></div>
            <div className={card}><p className="text-xs">Commandes (payées)</p><p className="text-xl font-semibold">{s.orders_count} ({s.orders_paid_count})</p></div>
            <div className={card}><p className="text-xs">Panier moyen</p><p className="text-xl font-semibold">{s.orders_paid_count ? formatFcfa(s.revenue_shop_fcfa / s.orders_paid_count) : "—"}</p></div>
            <div className={card}><p className="text-xs">Commandes à préparer</p><p className="text-xl font-semibold">{s.orders_to_prepare}</p></div>
            <div className={card}><p className="text-xs">Paiements en attente</p><p className="text-xl font-semibold">{s.pending_payments}</p></div>
            <div className={card}><p className="text-xs">RDV aujourd’hui</p><p className="text-xl font-semibold">{s.appointments_today}</p></div>
            <div className={card}><p className="text-xs">RDV sur la période</p><p className="text-xl font-semibold">{s.appointments_count}</p></div>
            <div className={card}><p className="text-xs">Taux d’annulation</p><p className="text-xl font-semibold">{pct(s.cancellations, s.appointments_count + s.cancellations)}</p></div>
            <div className={card}><p className="text-xs">Taux de présence</p><p className="text-xl font-semibold">{pct(s.completed, s.completed + s.no_shows)}</p></div>
            <div className={card}><p className="text-xs">Alertes stock bas</p><p className="text-xl font-semibold">{s.low_stock}</p></div>
            <div className={card}><p className="text-xs">Nouveaux clients</p><p className="text-xl font-semibold">{s.new_customers}</p></div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {([["Produits les plus vendus", s.top_products], ["Prestations les plus demandées", s.top_services]] as const).map(([title, rows]) => {
              const max = Math.max(1, ...rows.map((r) => r.qty));
              return (
                <section key={title} className={card}><h2 className="text-xl font-semibold">{title}</h2>
                  {rows.length === 0 ? <p className="text-sm">Aucune donnée.</p> : rows.map((r) => (
                    <div key={r.name} className="mt-2 text-sm"><div className="flex justify-between"><span>{r.name}</span><span>{r.qty}</span></div>
                      <div className="h-2 rounded bg-blush-100"><div className="h-2 rounded bg-forest-700" style={{ width: `${(r.qty / max) * 100}%` }} /></div></div>
                  ))}
                </section>
              );
            })}
          </div>
        </>
      )}
    </PageShell>
  );
}
