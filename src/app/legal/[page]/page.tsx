import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NotIntegrated, PageShell } from "@/components/ui";

const PAGES: Record<string, string> = {
  confidentialite: "Politique de confidentialité",
  cgv: "Conditions générales de vente",
  reservation: "Conditions de réservation et d’annulation",
};

type Props = { params: Promise<{ page: string }> };

export async function generateStaticParams() {
  return Object.keys(PAGES).map((page) => ({ page }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  return { title: PAGES[page] ?? "Mentions" };
}

export default async function Page({ params }: Props) {
  const { page } = await params;
  const title = PAGES[page];
  if (!title) notFound();
  return (
    <PageShell title={title}>
      <NotIntegrated>le texte juridique définitif doit être rédigé et validé par la direction (et un conseil juridique). Aucune politique commerciale n’est inventée ici.</NotIntegrated>
    </PageShell>
  );
}
