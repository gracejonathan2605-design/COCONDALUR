import type { Metadata } from "next";
import Link from "next/link";
import { NotIntegrated, PageShell } from "@/components/ui";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };
// Lecture des variables à la requête (et non au build) : évite un formulaire figé « désactivé ».
export const dynamic = "force-dynamic";

export default function Page() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const configured = Boolean(url && anonKey);
  return (
    <PageShell title="Connexion client" subtitle="Connectez-vous ou créez votre compte pour commander et réserver.">
      {!configured && <NotIntegrated>Supabase n’est pas configuré (variables <code>NEXT_PUBLIC_SUPABASE_URL</code> et <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> manquantes sur le serveur) : la connexion est désactivée.</NotIntegrated>}
      <AuthForm configured={configured} audience="customer" />
      <p className="text-sm text-forest-700">Vous faites partie de l’équipe ? <Link className="font-semibold underline underline-offset-4" href="/equipe/connexion">Connexion équipe</Link></p>
    </PageShell>
  );
}
