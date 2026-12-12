import Link from "next/link";
import { Lotus } from "./lotus";
import { AddToCart } from "./add-to-cart";
import { formatFcfa } from "@/lib/format";
import type { Product } from "@/lib/catalog";

export function ProductCard({ product }: { product: Product }) {
  const out = product.stock <= 0;
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-gold-300/60 bg-white shadow-sm transition-shadow hover:shadow-md">
      <Link href={`/produit/${product.slug}`} className="relative flex aspect-square items-center justify-center bg-gradient-to-br from-blush-100 to-ivory-dark">
        <Lotus className="h-16 w-16 text-gold-300 transition-transform group-hover:scale-105" />
        {product.isNew && <span className="absolute left-3 top-3 rounded-full bg-forest-700 px-2.5 py-0.5 text-xs text-ivory">Nouveau</span>}
        {product.compareAtFcfa && <span className="absolute right-3 top-3 rounded-full bg-gold-500 px-2.5 py-0.5 text-xs text-white">Promo</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-xs uppercase tracking-wide text-gold-700">{product.brand}</p>
        <h3 className="font-sans text-base font-semibold text-forest-900"><Link href={`/produit/${product.slug}`}>{product.name}</Link></h3>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-semibold text-forest-800">{formatFcfa(product.priceFcfa)}</span>
          {product.compareAtFcfa && <span className="text-sm text-forest-700/60 line-through">{formatFcfa(product.compareAtFcfa)}</span>}
        </p>
        <p className={`text-xs ${out ? "text-red-700" : product.stock <= 5 ? "text-gold-700" : "text-forest-500"}`}>
          {out ? "Rupture de stock" : product.stock <= 5 ? `Plus que ${product.stock} en stock` : "En stock"}
        </p>
        <div className="mt-3"><AddToCart product={product} disabled={out} /></div>
      </div>
    </article>
  );
}
