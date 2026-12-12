import { ButtonLink, PageShell } from "@/components/ui";

export default function NotFound() {
  return (
    <PageShell title="Page introuvable" subtitle="Cette page n’existe pas ou a été déplacée.">
      <ButtonLink href="/">Retour à l’accueil</ButtonLink>
    </PageShell>
  );
}
