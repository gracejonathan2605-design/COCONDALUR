import type { Metadata } from "next";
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
    <PageShell title="Mon compte">
      {!configured && <NotIntegrated>Supabase n’est pas configuré (variables <code>NEXT_PUBLIC_SUPABASE_URL</code> et <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> manquantes sur le serveur) : la connexion est désactivée.</NotIntegrated>}
      <AuthForm config={configured ? { url: url!, anonKey: anonKey! } : null} />
    </PageShell>
  );
}
