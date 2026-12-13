"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/components/cart-context";
import { PageShell, ButtonLink } from "@/components/ui";
import { formatFcfa } from "@/lib/format";

export default function Page() {
  const { lines, subtotal, count, setQty, remove } = useCart();

  return (
    <PageShell title="Votre panier" subtitle="Retrouvez vos essentiels bien-être avant de finaliser votre commande.">
      {lines.length === 0 ? (
        <section className="cart-empty">
          <span className="cart-empty__icon"><ShoppingBag aria-hidden="true" /></span>
          <p className="cart-empty__eyebrow">Votre sélection vous attend</p>
          <h2>Un panier prêt à accueillir vos essentiels</h2>
          <p>Découvrez les soins et produits choisis avec attention par COCON d’ALUR.</p>
          <ButtonLink href="/parapharmacie" variant="gold">Découvrir la parapharmacie</ButtonLink>
        </section>
      ) : (
        <div className="cart-layout">
          <section className="cart-list-wrap" aria-label="Articles de votre panier">
            <div className="cart-list-heading"><span>{count} article{count > 1 ? "s" : ""}</span><Link href="/parapharmacie">Continuer mes achats <ArrowRight aria-hidden="true" /></Link></div>
            <ul className="cart-list">
              {lines.map((line) => (
                <li key={line.productId} className="cart-line">
                  <div className="cart-line__visual" aria-hidden="true"><ShoppingBag /></div>
                  <div className="cart-line__details">
                    <Link href={"/produit/" + line.slug} className="cart-line__name">{line.name}</Link>
                    <span className="cart-line__unit">{formatFcfa(line.priceFcfa)} <small>l’unité</small></span>
                    <div className="cart-quantity" aria-label={"Quantité pour " + line.name}>
                      <button type="button" className="cart-quantity__button" aria-label={"Diminuer la quantité de " + line.name} onClick={() => setQty(line.productId, line.quantity - 1)}><Minus aria-hidden="true" /></button>
                      <span aria-live="polite" aria-atomic="true">{line.quantity}</span>
                      <button type="button" className="cart-quantity__button" aria-label={"Augmenter la quantité de " + line.name} onClick={() => setQty(line.productId, line.quantity + 1)}><Plus aria-hidden="true" /></button>
                    </div>
                  </div>
                  <div className="cart-line__total">
                    <strong>{formatFcfa(line.priceFcfa * line.quantity)}</strong>
                    <button type="button" className="cart-remove" onClick={() => remove(line.productId)} aria-label={"Retirer " + line.name + " du panier"}><Trash2 aria-hidden="true" /><span>Retirer</span></button>
                  </div>
                </li>
              ))}
            </ul>
            <p className="cart-reassurance">Vos prix et disponibilités seront revérifiés au moment de la commande.</p>
          </section>

          <aside className="cart-summary" aria-label="Résumé de la commande">
            <span className="cart-summary__eyebrow">Votre commande</span>
            <h2>Résumé</h2>
            <p className="cart-summary__row"><span>Sous-total</span><strong>{formatFcfa(subtotal)}</strong></p>
            <p className="cart-summary__note">Livraison, réductions et total définitif calculés par le serveur lors de la validation.</p>
            <ButtonLink href="/commande" variant="gold">Continuer vers la commande <ArrowRight aria-hidden="true" /></ButtonLink>
            <div className="cart-summary__trust"><span aria-hidden="true">✦</span> Un parcours simple, dans l’esprit COCON.</div>
          </aside>
        </div>
      )}
    </PageShell>
  );
}
