import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { ADMIN_ROLES, requireStaff } from "@/lib/auth";
import { setAppointmentStatus } from "./actions";

export const metadata: Metadata = { title: "Rendez-vous", robots: { index: false } };

function rangeStart(value: unknown) {
  const raw = String(value ?? "").replace(/^[[(]/, "").split(",")[0];
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala",
  }).format(date);
}

function relationName(value: { name?: string; display_name?: string } | { name?: string; display_name?: string }[] | null) {
  const item = Array.isArray(value) ? value[0] : value;
  return item?.name ?? item?.display_name ?? "—";
}

const field = "min-h-11 rounded-xl border border-gold-300 bg-white px-3 text-sm";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ sb, roles }, query] = await Promise.all([requireStaff(ADMIN_ROLES), searchParams]);
  const { data, error } = await sb.from("appointments").select("id,status,during,contact_name,contact_phone,service:services(name),professional:professionals(display_name)").not("status", "in", "(hold,expired)").order("during", { ascending: false }).limit(100);
  const canManage = roles.includes("super_admin") || roles.includes("wellness_manager");
  return (
    <PageShell title="Rendez-vous" subtitle="Confirmez les demandes et clôturez les rendez-vous. Les notes privées ne sont jamais affichées ici.">
      {query.status && <p role="status" className={`rounded-xl p-3 text-sm ${query.status === "error" ? "bg-blush-100 text-red-800" : "bg-forest-50 text-forest-900"}`}>
        {query.status === "error" ? "Le changement de statut a échoué. Vérifiez les droits et appliquez la migration 0005." : "Statut du rendez-vous mis à jour."}
      </p>}
      {error && <p role="alert">{error.message}</p>}
      <ul className="space-y-2 text-sm">
        {(data ?? []).map((a) => (
          <li key={a.id} className="rounded-xl border border-gold-300/60 bg-white p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{rangeStart(a.during)} · {a.status}</p>
                <p>{relationName(a.service)} avec {relationName(a.professional)}</p>
                <p>{a.contact_name || "Client"}{a.contact_phone ? ` · ${a.contact_phone}` : ""}</p>
              </div>
              {canManage && ((a.status === "pending" && <form action={setAppointmentStatus} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={a.id} />
                <label className="sr-only" htmlFor={`status-${a.id}`}>Nouveau statut</label>
                <select id={`status-${a.id}`} name="status" className={field}><option value="confirmed">Confirmer</option><option value="cancelled">Annuler</option></select>
                <button className="min-h-11 rounded-full bg-forest-700 px-4 text-ivory">Mettre à jour</button>
              </form>) || (a.status === "confirmed" && <form action={setAppointmentStatus} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={a.id} />
                <label className="sr-only" htmlFor={`status-${a.id}`}>Nouveau statut</label>
                <select id={`status-${a.id}`} name="status" className={field}><option value="completed">Terminé</option><option value="no_show">Absent</option><option value="cancelled">Annuler</option></select>
                <button className="min-h-11 rounded-full bg-forest-700 px-4 text-ivory">Mettre à jour</button>
              </form>))}
            </div>
          </li>
        ))}
        {(data ?? []).length === 0 && <li>Aucun rendez-vous.</li>}
      </ul>
    </PageShell>
  );
}
