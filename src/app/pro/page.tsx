import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { PRO_ROLES, requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Espace professionnel", robots: { index: false } };

export default async function Page() {
  const { sb } = await requireStaff(PRO_ROLES);
  // La RLS (appointments.own) ne renvoie que les rendez-vous du professionnel connecté.
  const { data, error } = await sb.from("appointments").select("id,status,during").not("status", "in", "(hold,expired)").order("during", { ascending: true }).limit(100);
  return (
    <PageShell title="Mon agenda" subtitle="Seuls vos rendez-vous sont visibles. Notes privées et indisponibilités : non encore intégrées à l’interface.">
      {error && <p role="alert">{error.message}</p>}
      <ul className="space-y-2 text-sm">
        {(data ?? []).map((a) => <li key={a.id} className="rounded-xl border border-gold-300/60 bg-white p-3">{String(a.during)} · {a.status}</li>)}
        {(data ?? []).length === 0 && <li>Aucun rendez-vous.</li>}
      </ul>
    </PageShell>
  );
}
