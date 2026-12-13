import type { Metadata } from "next";
import { DemoBanner, NotIntegrated, PageShell } from "@/components/ui";
import { getProfessionals, getServices } from "@/lib/catalog";
import { BookingFlow } from "./booking-flow";

export const metadata: Metadata = { title: "Réserver un soin", description: "Réservez un soin, une consultation nutritionnelle ou un rendez-vous de kinésithérapie." };

export default async function Page({ searchParams }: { searchParams: Promise<{ prestation?: string; reprise?: string }> }) {
  const sp = await searchParams;
  const [services, pros] = await Promise.all([getServices(), getProfessionals()]);
  return (
    <PageShell title="Réserver un soin" subtitle="Choisissez votre soin et un créneau réellement disponible. Le règlement se fait directement au centre à votre arrivée.">
      <DemoBanner show={services.isDemo} />
      {services.isDemo && <NotIntegrated>en mode démonstration (Supabase non configuré), les créneaux sont calculés à partir d’horaires fictifs et aucune réservation n’est enregistrée.</NotIntegrated>}
      <div className="max-w-xl"><BookingFlow services={services.data} professionals={pros.data} initialService={sp.prestation} resume={sp.reprise === "1"} /></div>
    </PageShell>
  );
}
