import Link from "next/link";
import { Info } from "lucide-react";
import type { ReactNode } from "react";

export function DemoBanner({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <div role="note" className="demo-banner">
      <Info className="demo-banner__icon" />
      <p><strong>Données de démonstration.</strong> Produits, prix, prestations et professionnels affichés ici sont fictifs et seront remplacés par les données réelles saisies au back-office.</p>
    </div>
  );
}

export function NotIntegrated({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="not-integrated">
      <strong>Fonctionnalité non encore intégrée : </strong>{children}
    </div>
  );
}

export function Section({ title, subtitle, children, className = "" }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`section-shell ${className}`}>
      <h2 className="section-title">{title}</h2>
      {subtitle && <p className="section-subtitle">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function PageShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="page-shell">
      <header className="page-shell__intro">
        <span className="page-shell__eyebrow">COCON d’ALUR · Yaoundé</span>
        <h1 className="page-shell__title">{title}</h1>
        {subtitle && <p className="page-shell__subtitle">{subtitle}</p>}
      </header>
      <div className="page-shell__content space-y-6">{children}</div>
    </div>
  );
}

export const buttonClass = {
  primary: "button-link button-link--primary",
  gold: "button-link button-link--gold",
  outline: "button-link button-link--outline",
};

export function ButtonLink({ href, variant = "primary", children }: { href: string; variant?: keyof typeof buttonClass; children: ReactNode }) {
  return <Link href={href} className={buttonClass[variant]}>{children}</Link>;
}
