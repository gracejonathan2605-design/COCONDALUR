import type { Metadata } from "next";
import { NotIntegrated, PageShell } from "@/components/ui";
import { paymentsEnabled } from "@/lib/payments";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getRoles } from "@/lib/auth";
import Link from "next/link";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Commande", robots: { index: false } };

export default async function Page() {
  const enabled = paymentsEnabled();
  const configured = isSupabaseConfigured();
  let hasCustomerAccess = false;
  if (configured) {
    const sb = await createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (user) hasCustomerAccess = (await getRoles(sb, user.id)).includes("customer");
  }
  return (
    <PageShell title="Valider la commande" subtitle="Quelques détails pour préparer votre commande avec soin.">
      {!configured && <NotIntegrated>Supabase n’est pas configuré : la commande ne peut pas être enregistrée (mode démonstration).</NotIntegrated>}
      {!enabled && (
        <NotIntegrated>
          le paiement en ligne (MTN Mobile Money, Orange Money, carte) n’est pas relié à un prestataire réel. La commande est enregistrée « en attente de paiement » ; aucun paiement n’est simulé et rien n’est marqué « payé » sans confirmation serveur du prestataire.
        </NotIntegrated>
      )}
      {!configured ? (
        <section className="checkout-signin">
          <span className="checkout-signin__eyebrow">Commande indisponible</span>
          <h2>La validation sera bientôt disponible</h2>
          <p>Le service de commande n’est pas encore configuré. Votre panier reste enregistré sur cet appareil.</p>
        </section>
      ) : !hasCustomerAccess ? (
        <section className="checkout-signin">
          <span className="checkout-signin__eyebrow">Une dernière étape</span>
          <h2>Connectez-vous pour continuer</h2>
          <p>La commande est réservée aux comptes clients. Votre panier reste enregistré sur cet appareil ; après connexion client, vous reviendrez directement ici.</p>
          <Link className="button-link button-link--primary" href="/connexion?retour=commande">Connexion client</Link>
        </section>
      ) : <CheckoutForm paymentsEnabled={enabled} />}
    </PageShell>
  );
}
