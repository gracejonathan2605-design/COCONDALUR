import type { Metadata } from "next";
import { NotIntegrated, PageShell } from "@/components/ui";
import { paymentsEnabled } from "@/lib/payments";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Commande", robots: { index: false } };

export default function Page() {
  const enabled = paymentsEnabled();
  return (
    <PageShell title="Valider la commande">
      {!isSupabaseConfigured() && <NotIntegrated>Supabase n’est pas configuré : la commande ne peut pas être enregistrée (mode démonstration).</NotIntegrated>}
      {!enabled && (
        <NotIntegrated>
          le paiement en ligne (MTN Mobile Money, Orange Money, carte) n’est pas relié à un prestataire réel. La commande est enregistrée « en attente de paiement » ; aucun paiement n’est simulé et rien n’est marqué « payé » sans confirmation serveur du prestataire.
        </NotIntegrated>
      )}
      <CheckoutForm paymentsEnabled={enabled} />
    </PageShell>
  );
}
