"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ShoppingBag } from "lucide-react";
import { useCart } from "./cart-context";
import { buttonClass } from "./ui";

export function AddToCart({ product, disabled }: { product: { id: string; slug: string; name: string; priceFcfa: number }; disabled?: boolean }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  return (
    <div className="add-to-cart-actions">
      <button
        type="button"
        disabled={disabled}
        className={`${buttonClass.primary} w-full gap-2 disabled:cursor-not-allowed disabled:opacity-50`}
        onClick={() => {
          add({ productId: product.id, slug: product.slug, name: product.name, priceFcfa: product.priceFcfa });
          setDone(true);
        }}
      >
        {done ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
        {disabled ? "Rupture de stock" : done ? "Ajouté au panier" : "Ajouter au panier"}
      </button>
      {done && <Link className="add-to-cart-next" href="/panier">Voir mon panier <ArrowRight aria-hidden="true" /></Link>}
    </div>
  );
}
