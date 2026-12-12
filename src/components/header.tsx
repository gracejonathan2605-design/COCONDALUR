"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, Menu, ShoppingBag, User, X } from "lucide-react";
import { NAV } from "@/lib/site";
import { Lotus } from "./lotus";
import { useCart } from "./cart-context";

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { count } = useCart();
  const [me, setMe] = useState({ loggedIn: false, admin: false, pro: false });
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  useEffect(() => {
    fetch("/api/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setMe(d)).catch(() => {});
  }, []);
  const linkCls = "site-header__admin-link hidden px-2 py-2 sm:inline";
  const accountHref = me.admin ? "/admin" : me.pro ? "/pro" : me.loggedIn ? "/compte" : "/connexion";
  const accountLabel = me.admin ? "Ouvrir l’administration" : me.pro ? "Ouvrir l’espace professionnel" : me.loggedIn ? "Mon compte" : "Connexion client";
  return (
    <header className="site-header">
      <div className="announcement-bar"><span className="announcement-bar__dot" aria-hidden="true" /> Beauté, bien-être & douceur à Yaoundé <span className="announcement-bar__dot" aria-hidden="true" /></div>
      <div className="site-header__inner">
        <Link href="/" className="brand-lockup" aria-label="COCON d’ALUR — accueil">
          <Lotus className="brand-lockup__icon h-8 w-8" />
          <span className="brand-lockup__name">COCON d’ALUR</span>
        </Link>
        <nav className="site-nav hidden md:flex" aria-label="Navigation principale">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="site-nav__link" aria-current={pathname === n.href || pathname.startsWith(`${n.href}/`) ? "page" : undefined}>{n.label}</Link>
          ))}
        </nav>
        <div className="site-header__tools">
          {me.admin && <Link href="/admin" className={linkCls}>Administration</Link>}
          {me.pro && <Link href="/pro" className="site-header__admin-link hidden px-2 py-2 sm:inline">Espace pro</Link>}
          <Link href={accountHref} className="site-icon-button" aria-label={accountLabel}><User className="h-5 w-5" /></Link>
          {me.loggedIn && (
            <form action="/deconnexion" method="post" className="site-header__logout">
              <button className="site-icon-button" aria-label="Se déconnecter" title="Se déconnecter"><LogOut className="h-5 w-5" /></button>
            </form>
          )}
          <Link href="/panier" className="site-icon-button relative" aria-label={`Panier, ${count} article(s)`}>
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && <span className="site-cart-count">{count}</span>}
          </Link>
          <button className="site-icon-button site-menu-toggle md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-navigation" className="mobile-navigation md:hidden" aria-label="Navigation mobile">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={pathname === n.href || pathname.startsWith(`${n.href}/`) ? "page" : undefined}>{n.label}</Link>
          ))}
          {me.admin && <Link href="/admin" onClick={() => setOpen(false)}>Administration</Link>}
          {me.pro && <Link href="/pro" onClick={() => setOpen(false)}>Espace pro</Link>}
          <Link href={accountHref} onClick={() => setOpen(false)}>{me.admin ? "Administration" : me.pro ? "Espace professionnel" : me.loggedIn ? "Mon compte" : "Connexion client"}</Link>
          {me.loggedIn && <form action="/deconnexion" method="post"><button className="site-mobile-logout">Se déconnecter</button></form>}
        </nav>
      )}
    </header>
  );
}
