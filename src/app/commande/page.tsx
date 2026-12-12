import type { Metadata } from "next";
import { NotIntegrated, PageShell } from "@/components/ui";
import { paymentsEnabled } from "@/lib/payments";

export const metadata: Metadata = { title: "Commande", robots: { index: false } };

export default function Page() {
  const enabled = paymentsEnabled();
  return (
    <PageShell title="Valider la commande">
      {!enabled && (
        <NotIntegrated>
          le paiement en ligne (MTN Mobile Money, Orange Money, carte) n’est pas encore relié à un prestataire réel (Campay, Monetbil ou Flutterwave à choisir et configurer avec des identifiants sandbox). Aucune commande ne peut être marquée « payée » tant que le prestataire n’a pas confirmé la transaction côté serveur ; aucun paiement n’est simulé.
        </NotIntegrated>
      )}
      <p className="text-sm text-forest-700">Le tunnel de commande (adresse, livraison, code promo, récapitulatif) sera branché sur les tables <code>orders</code>, <code>order_items</code> et <code>payments</code> : les prix y sont toujours recalculés côté serveur depuis la base.</p>
    </PageShell>
  );
}
