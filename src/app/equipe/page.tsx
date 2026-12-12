import type { Metadata } from "next";
import { DemoBanner, PageShell } from "@/components/ui";
import { getProfessionals } from "@/lib/catalog";

export const metadata: Metadata = { title: "Notre équipe" };

export default async function Page() {
  const { data, isDemo } = await getProfessionals();
  return (
    <PageShell title="Notre équipe" subtitle="Seuls les professionnels validés par l’administration sont présentés.">
      <DemoBanner show={isDemo} />
      <div className="grid gap-5 md:grid-cols-3">
        {data.map((p) => (
          <article key={p.id} className="rounded-2xl border border-gold-300/60 bg-white p-6">
            <h2 className="text-2xl font-semibold text-forest-800">{p.name}</h2>
            <p className="text-sm text-gold-700">{p.title}</p>
            <p className="mt-2 text-sm text-forest-700">{p.bio}</p>
            {p.specialties.length > 0 && <p className="mt-3 text-xs text-forest-700/80">{p.specialties.join(" · ")}</p>}
          </article>
        ))}
      </div>
      {data.length === 0 && <p>Aucun professionnel publié pour le moment.</p>}
    </PageShell>
  );
}
