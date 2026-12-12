"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, ShoppingBag, User, X } from "lucide-react";
import { NAV } from "@/lib/site";
import { Lotus } from "./lotus";
import { useCart } from "./cart-context";

export function Header() {
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-gold-300/50 bg-ivory/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 text-forest-800" aria-label="COCON d’ALUR — accueil">
          <Lotus className="h-8 w-8 text-gold-500" />
          <span className="font-display text-2xl font-semibold tracking-wide">COCON d’ALUR</span>
        </Link>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Navigation principale">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-sm font-medium text-forest-800 hover:text-gold-700">{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link href="/compte" className="rounded-full p-2 text-forest-800 hover:bg-blush-100" aria-label="Mon compte"><User className="h-5 w-5" /></Link>
          <Link href="/panier" className="relative rounded-full p-2 text-forest-800 hover:bg-blush-100" aria-label={`Panier, ${count} article(s)`}>
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-xs font-semibold text-white">{count}</span>}
          </Link>
          <button className="rounded-full p-2 text-forest-800 hover:bg-blush-100 md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-gold-300/50 bg-ivory px-4 py-3 md:hidden" aria-label="Navigation mobile">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 text-forest-800 hover:bg-blush-100">{n.label}</Link>
          ))}
        </nav>
      )}
    </header>
  );
}
