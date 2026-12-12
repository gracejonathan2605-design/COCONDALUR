import type { Metadata } from "next";
import { ButtonLink, DemoBanner, PageShell } from "@/components/ui";
import { getServices } from "@/lib/catalog";
import { GROUP_LABEL } from "@/lib/demo-data";
import { formatDuration, formatFcfa } from "@/lib/format";

export const metadata: Metadata = { title: "Centre de bien-être", description: "Soins esthétiques, massages, consultation nutritionnelle et kinésithérapie." };

export default async function Page() {
  const { data, isDemo } = await getServices();
  const groups = Object.entries(GROUP_LABEL).map(([k, label]) => ({ label, items: data.filter((s) => s.group === k) })).filter((g) => g.items.length);
  return (
    <PageShell title="Centre de bien-être" subtitle="Les soins esthétiques ne sont pas des actes médicaux.">
      <DemoBanner show={isDemo} />
      {groups.map((g) => (
        <section key={g.label}>
          <h2 className="mb-3 text-2xl font-semibold text-forest-800">{g.label}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {g.items.map((s) => (
              <article key={s.id} className="flex flex-col rounded-2xl border border-gold-300/60 bg-white p-5">
                <h3 className="text-xl font-semibold text-forest-900">{s.name}</h3>
                <p className="mt-1 flex-1 text-sm text-forest-700/80">{s.description}</p>
                <p className="mt-3 text-sm font-medium">{formatDuration(s.durationMinutes)} · {formatFcfa(s.priceFcfa)}</p>
                <div className="mt-4"><ButtonLink href={`/reserver?prestation=${s.id}`} variant="gold">Réserver</ButtonLink></div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {data.length === 0 && <p>Aucune prestation publiée pour le moment.</p>}
    </PageShell>
  );
}
