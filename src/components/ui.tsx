import Link from "next/link";
import { Info } from "lucide-react";
import type { ReactNode } from "react";

export function DemoBanner({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <div role="note" className="flex items-start gap-2 rounded-xl border border-gold-300 bg-gold-300/15 px-4 py-3 text-sm text-forest-900">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
      <p><strong>Données de démonstration.</strong> Produits, prix, prestations et professionnels affichés ici sont fictifs et seront remplacés par les données réelles saisies au back-office.</p>
    </div>
  );
}

export function NotIntegrated({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="rounded-xl border border-blush-300 bg-blush-50 px-4 py-3 text-sm text-forest-900">
      <strong>Fonctionnalité non encore intégrée : </strong>{children}
    </div>
  );
}

export function Section({ title, subtitle, children, className = "" }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`mx-auto max-w-6xl px-4 py-10 ${className}`}>
      <h2 className="text-3xl font-semibold text-forest-800 md:text-4xl">{title}</h2>
      {subtitle && <p className="mt-1 text-forest-700/80">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function PageShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-semibold text-forest-800 md:text-5xl">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-forest-700/80">{subtitle}</p>}
      <div className="mt-8 space-y-6">{children}</div>
    </div>
  );
}

const btn = "inline-flex min-h-11 items-center justify-center rounded-full px-6 text-sm font-semibold transition-colors";
export const buttonClass = {
  primary: `${btn} bg-forest-700 text-ivory hover:bg-forest-800`,
  gold: `${btn} bg-gold-500 text-white hover:bg-gold-700`,
  outline: `${btn} border border-forest-700 text-forest-800 hover:bg-forest-50`,
};

export function ButtonLink({ href, variant = "primary", children }: { href: string; variant?: keyof typeof buttonClass; children: ReactNode }) {
  return <Link href={href} className={buttonClass[variant]}>{children}</Link>;
}
