import type { Metadata } from "next";
import { NotIntegrated, PageShell } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default function Page() {
  const configured = isSupabaseConfigured();
  return (
    <PageShell title="Mon compte">
      {!configured && <NotIntegrated>Supabase n’est pas configuré (variables <code>NEXT_PUBLIC_SUPABASE_URL</code> et <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> manquantes) : la connexion est désactivée.</NotIntegrated>}
      <AuthForm configured={configured} />
    </PageShell>
  );
}
