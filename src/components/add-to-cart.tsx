"use client";

import { useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "./cart-context";
import { buttonClass } from "./ui";

export function AddToCart({ product, disabled }: { product: { id: string; slug: string; name: string; priceFcfa: number }; disabled?: boolean }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      className={`${buttonClass.primary} w-full gap-2 disabled:cursor-not-allowed disabled:opacity-50`}
      onClick={() => {
        add({ productId: product.id, slug: product.slug, name: product.name, priceFcfa: product.priceFcfa });
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
      {disabled ? "Rupture de stock" : done ? "Ajouté" : "Ajouter au panier"}
    </button>
  );
}
