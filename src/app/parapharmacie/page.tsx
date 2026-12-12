import type { Metadata } from "next";
import Link from "next/link";
import { DemoBanner, PageShell } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { getCategories, getProducts } from "@/lib/catalog";

export const metadata: Metadata = { title: "Parapharmacie", description: "Dermocosmétique, soins du visage et du corps, hygiène, nutrition et puériculture." };

type Search = { q?: string; categorie?: string; dispo?: string; max?: string; tri?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const [cats, prods] = await Promise.all([getCategories(), getProducts()]);
  const q = sp.q?.trim().toLowerCase();
  const max = sp.max ? Number(sp.max) : undefined;
  let list = prods.data.filter((p) =>
    (!sp.categorie || p.categorySlug === sp.categorie) &&
    (!q || `${p.name} ${p.brand} ${p.description}`.toLowerCase().includes(q)) &&
    (sp.dispo !== "1" || p.stock > 0) &&
    (!max || Number.isNaN(max) || p.priceFcfa <= max));
  if (sp.tri === "prix-asc") list = [...list].sort((a, b) => a.priceFcfa - b.priceFcfa);
  if (sp.tri === "prix-desc") list = [...list].sort((a, b) => b.priceFcfa - a.priceFcfa);

  const field = "min-h-11 rounded-xl border border-gold-300 bg-white px-3 text-sm";
  return (
    <PageShell title="Parapharmacie" subtitle="Dermocosmétique, soins, hygiène, nutrition et puériculture.">
      <DemoBanner show={prods.isDemo} />
      <form className="flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={sp.q} placeholder="Rechercher un produit" aria-label="Rechercher" className={`${field} flex-1 min-w-48`} />
        <select name="categorie" defaultValue={sp.categorie ?? ""} aria-label="Catégorie" className={field}>
          <option value="">Toutes les catégories</option>
          {cats.data.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <input name="max" type="number" min={0} defaultValue={sp.max} placeholder="Prix max (FCFA)" aria-label="Prix maximum" className={`${field} w-40`} />
        <select name="tri" defaultValue={sp.tri ?? ""} aria-label="Tri" className={field}>
          <option value="">Pertinence</option><option value="prix-asc">Prix croissant</option><option value="prix-desc">Prix décroissant</option>
        </select>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="dispo" value="1" defaultChecked={sp.dispo === "1"} /> En stock</label>
        <button className="min-h-11 rounded-full bg-forest-700 px-6 text-sm font-semibold text-ivory hover:bg-forest-800">Filtrer</button>
      </form>
      {list.length === 0 ? (
        <p className="text-forest-700">Aucun produit ne correspond. <Link className="underline" href="/parapharmacie">Réinitialiser</Link></p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      )}
      <p className="text-xs text-forest-700/70">Les informations produits sont indicatives et ne remplacent pas l’avis d’un professionnel de santé.</p>
    </PageShell>
  );
}
