import type { Metadata } from "next";
import Link from "next/link";
import { NotIntegrated, PageShell } from "@/components/ui";
import { AuthForm } from "@/app/connexion/auth-form";

export const metadata: Metadata = { title: "Connexion équipe", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function TeamLoginPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <PageShell title="Espace équipe" subtitle="Connexion réservée aux comptes auxquels la direction a attribué un rôle d’équipe.">
      {!configured && <NotIntegrated>Supabase n’est pas configuré sur le serveur : la connexion équipe est désactivée.</NotIntegrated>}
      <AuthForm configured={configured} audience="staff" />
      <p className="text-sm text-forest-700">Vous êtes client ? <Link className="font-semibold underline underline-offset-4" href="/connexion">Connexion client</Link></p>
    </PageShell>
  );
}
