import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { ButtonLink, DemoBanner, Section } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { Lotus } from "@/components/lotus";
import { getCategories, getProducts, getServices } from "@/lib/catalog";
import { formatDuration, formatFcfa } from "@/lib/format";
import { SITE } from "@/lib/site";

export default async function HomePage() {
  const [cats, prods, servs] = await Promise.all([getCategories(), getProducts(), getServices()]);
  const featured = prods.data.filter((p) => p.isFeatured || p.isNew).slice(0, 4);
  const isDemo = prods.isDemo || servs.isDemo;

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-forest-900 via-forest-800 to-forest-700 text-ivory">
        <Lotus className="pointer-events-none absolute -right-10 -top-10 h-80 w-80 text-gold-300/15" />
        <div className="mx-auto max-w-6xl px-4 py-20 md:py-28">
          <p className="animate-fade-up text-sm uppercase tracking-[0.25em] text-gold-300">Parapharmacie · Centre de bien-être</p>
          <h1 className="animate-fade-up mt-4 max-w-2xl text-5xl font-semibold leading-tight md:text-6xl">{SITE.signature}</h1>
          <p className="animate-fade-up mt-5 max-w-xl text-lg text-ivory/80">Dermocosmétique, soins et rituels de bien-être à Yaoundé, dans un cadre chaleureux et raffiné.</p>
          <div className="animate-fade-up mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/parapharmacie" variant="gold">Acheter un produit</ButtonLink>
            <Link href="/reserver" className="inline-flex min-h-11 items-center justify-center rounded-full border border-gold-300 px-6 text-sm font-semibold text-gold-300 hover:bg-white/10">Réserver un soin</Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pt-6"><DemoBanner show={isDemo} /></div>

      <Section title="La parapharmacie" subtitle="Nos univers de soins">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {cats.data.map((c) => (
            <Link key={c.id} href={`/parapharmacie?categorie=${c.slug}`} className="rounded-2xl border border-gold-300/60 bg-white p-5 text-forest-800 transition hover:border-gold-500 hover:bg-blush-50">
              <Sparkles className="mb-2 h-5 w-5 text-gold-500" />
              <span className="font-display text-xl font-semibold">{c.name}</span>
            </Link>
          ))}
        </div>
      </Section>

      {featured.length > 0 && (
        <Section title="Produits populaires et nouveautés">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{featured.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </Section>
      )}

      <Section title="Le centre de bien-être" subtitle="Soins, massages et accompagnement">
        <div className="grid gap-4 md:grid-cols-3">
          {servs.data.slice(0, 3).map((s) => (
            <Link key={s.id} href="/reserver" className="rounded-2xl border border-gold-300/60 bg-blush-50 p-6 transition hover:shadow-md">
              <h3 className="text-2xl font-semibold text-forest-800">{s.name}</h3>
              <p className="mt-1 text-sm text-forest-700/80">{formatDuration(s.durationMinutes)} · {formatFcfa(s.priceFcfa)}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-gold-700">Réserver <ArrowRight className="h-4 w-4" /></span>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="Avis clients">
        <p className="text-forest-700/80">Les avis clients seront publiés ici après validation par l’équipe. Aucun avis n’est affiché tant qu’aucun n’a été validé.</p>
      </Section>
    </>
  );
}
