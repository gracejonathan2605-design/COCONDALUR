import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "Accès refusé", robots: { index: false } };

export default function Page() {
  return (
    <PageShell title="Accès refusé">
      <p>Votre compte n’a pas les droits nécessaires pour consulter cette page. Si vous pensez qu’il s’agit d’une erreur, demandez à un administrateur de vérifier votre rôle.</p>
      <p><Link href="/compte" className="underline">Retour à mon espace</Link></p>
    </PageShell>
  );
}
