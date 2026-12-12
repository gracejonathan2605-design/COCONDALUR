import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { ADMIN_ROLES, requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Rendez-vous", robots: { index: false } };

export default async function Page() {
  const { sb } = await requireStaff(ADMIN_ROLES);
  const { data, error } = await sb.from("appointments").select("id,status,during,professional_id,service_id").not("status", "in", "(hold,expired)").order("during", { ascending: false }).limit(100);
  return (
    <PageShell title="Rendez-vous" subtitle="Liste des rendez-vous (la RLS limite la visibilité selon votre rôle). Les notes privées ne sont jamais affichées ici.">
      {error && <p role="alert">{error.message}</p>}
      <ul className="space-y-2 text-sm">
        {(data ?? []).map((a) => (
          <li key={a.id} className="rounded-xl border border-gold-300/60 bg-white p-3">{String(a.during)} · {a.status}</li>
        ))}
        {(data ?? []).length === 0 && <li>Aucun rendez-vous.</li>}
      </ul>
    </PageShell>
  );
}
