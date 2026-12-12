"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart } from "@/components/cart-context";
import { PageShell, ButtonLink } from "@/components/ui";
import { formatFcfa } from "@/lib/format";

export default function Page() {
  const { lines, subtotal, setQty, remove } = useCart();
  return (
    <PageShell title="Panier">
      {lines.length === 0 ? (
        <p>Votre panier est vide. <Link href="/parapharmacie" className="underline">Découvrir la parapharmacie</Link></p>
      ) : (
        <div className="grid gap-8 md:grid-cols-[1fr_320px]">
          <ul className="divide-y divide-gold-300/50 rounded-2xl border border-gold-300/60 bg-white">
            {lines.map((l) => (
              <li key={l.productId} className="flex items-center gap-3 p-4">
                <div className="flex-1"><Link href={`/produit/${l.slug}`} className="font-semibold text-forest-900">{l.name}</Link><p className="text-sm">{formatFcfa(l.priceFcfa)}</p></div>
                <div className="flex items-center gap-1">
                  <button aria-label="Diminuer" className="rounded-full p-2 hover:bg-blush-100" onClick={() => setQty(l.productId, l.quantity - 1)}><Minus className="h-4 w-4" /></button>
                  <span className="w-6 text-center" aria-live="polite">{l.quantity}</span>
                  <button aria-label="Augmenter" className="rounded-full p-2 hover:bg-blush-100" onClick={() => setQty(l.productId, l.quantity + 1)}><Plus className="h-4 w-4" /></button>
                </div>
                <button aria-label={`Retirer ${l.name}`} className="rounded-full p-2 hover:bg-blush-100" onClick={() => remove(l.productId)}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <aside className="h-fit space-y-3 rounded-2xl border border-gold-300/60 bg-white p-5">
            <p className="flex justify-between"><span>Sous-total</span><strong>{formatFcfa(subtotal)}</strong></p>
            <p className="text-xs text-forest-700/70">Livraison et réductions calculées à la validation, côté serveur.</p>
            <ButtonLink href="/commande" variant="gold">Valider la commande</ButtonLink>
          </aside>
        </div>
      )}
    </PageShell>
  );
}
