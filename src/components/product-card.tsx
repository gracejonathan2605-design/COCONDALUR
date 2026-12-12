import Link from "next/link";
import { Lotus } from "./lotus";
import { AddToCart } from "./add-to-cart";
import { formatFcfa } from "@/lib/format";
import type { Product } from "@/lib/catalog";

export function ProductCard({ product }: { product: Product }) {
  const out = product.stock <= 0;
  return (
    <article className="product-card group flex flex-col">
      <Link href={`/produit/${product.slug}`} className="product-card__visual">
        <span className="absolute left-3 top-3 z-10 rounded-full bg-white/85 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-forest-800">COCON sélection</span>
        <Lotus className="product-card__lotus" aria-hidden="true" />
        {product.isNew && <span className="absolute bottom-3 left-3 z-10 rounded-full bg-forest-700 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-ivory">Nouveau</span>}
        {product.compareAtFcfa && <span className="absolute right-3 top-3 z-10 rounded-full bg-gold-500 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-white">Promo</span>}
      </Link>
      <div className="product-card__body">
        {product.brand && <p className="product-card__brand">{product.brand}</p>}
        <h3 className="product-card__name"><Link href={`/produit/${product.slug}`}>{product.name}</Link></h3>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="product-card__price">{formatFcfa(product.priceFcfa)}</span>
          {product.compareAtFcfa && <span className="text-xs text-forest-700/60 line-through">{formatFcfa(product.compareAtFcfa)}</span>}
        </p>
        <p className={`text-[10px] ${out ? "text-red-700" : product.stock <= 5 ? "text-gold-700" : "text-forest-500"}`}>
          {out ? "Rupture de stock" : product.stock <= 5 ? `Plus que ${product.stock} en stock` : "En stock"}
        </p>
        <div className="mt-3"><AddToCart product={product} disabled={out} /></div>
      </div>
    </article>
  );
}
