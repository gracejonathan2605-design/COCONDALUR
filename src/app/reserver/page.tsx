import type { Metadata } from "next";
import { DemoBanner, NotIntegrated, PageShell } from "@/components/ui";
import { getProfessionals, getServices } from "@/lib/catalog";
import { paymentsEnabled } from "@/lib/payments";
import { BookingFlow } from "./booking-flow";

export const metadata: Metadata = { title: "Réserver un soin", description: "Réservez un soin, une consultation nutritionnelle ou un rendez-vous de kinésithérapie." };

export default async function Page({ searchParams }: { searchParams: Promise<{ prestation?: string }> }) {
  const sp = await searchParams;
  const [services, pros] = await Promise.all([getServices(), getProfessionals()]);
  return (
    <PageShell title="Réserver un soin" subtitle="Seuls les créneaux réellement disponibles sont proposés.">
      <DemoBanner show={services.isDemo} />
      {services.isDemo && <NotIntegrated>en mode démonstration (Supabase non configuré), les créneaux sont calculés à partir d’horaires fictifs et aucune réservation n’est enregistrée.</NotIntegrated>}
      {!paymentsEnabled() && <NotIntegrated>le paiement en ligne des prestations n’est pas activé (aucun prestataire intégré).</NotIntegrated>}
      <div className="max-w-xl"><BookingFlow services={services.data} professionals={pros.data} initialService={sp.prestation} /></div>
    </PageShell>
  );
}
