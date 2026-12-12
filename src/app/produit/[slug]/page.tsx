import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoBanner, PageShell } from "@/components/ui";
import { AddToCart } from "@/components/add-to-cart";
import { ProductCard } from "@/components/product-card";
import { Lotus } from "@/components/lotus";
import { getProduct, getProducts } from "@/lib/catalog";
import { formatFcfa } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await getProduct(slug);
  return data ? { title: data.name, description: data.description.slice(0, 150) } : {};
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const { data: product, isDemo } = await getProduct(slug);
  if (!product) notFound();
  const all = await getProducts();
  const similar = all.data.filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id).slice(0, 4);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.description,
    offers: { "@type": "Offer", priceCurrency: "XAF", price: product.priceFcfa, availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };
  return (
    <PageShell title={product.name}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <DemoBanner show={isDemo} />
      <div className="grid gap-8 md:grid-cols-2">
        <div className="flex aspect-square items-center justify-center rounded-3xl bg-gradient-to-br from-blush-100 to-ivory-dark"><Lotus className="h-28 w-28 text-gold-300" /></div>
        <div className="space-y-4">
          <p className="text-sm uppercase tracking-wide text-gold-700">{product.brand}</p>
          <p className="text-3xl font-semibold text-forest-800">{formatFcfa(product.priceFcfa)}</p>
          <p className="text-forest-700">{product.description}</p>
          <p className="text-sm">{product.stock > 0 ? "En stock" : "Rupture de stock"}</p>
          <AddToCart product={product} disabled={product.stock <= 0} />
          <p className="text-xs text-forest-700/70">Information indicative : ne se substitue pas à un conseil professionnel.</p>
        </div>
      </div>
      {similar.length > 0 && (
        <section><h2 className="mb-4 text-2xl font-semibold text-forest-800">Produits similaires</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{similar.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </PageShell>
  );
}
