import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { deleteSchedule, saveSchedule } from "./actions";

export const metadata: Metadata = { title: "Horaires et pauses", robots: { index: false } };

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";
const weekdays = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ sb }, query] = await Promise.all([requireStaff(["wellness_manager"]), searchParams]);
  const [{ data: professionals, error }, { data: availabilities }, { data: breaks }] = await Promise.all([
    sb.from("professionals").select("id,display_name,job_title,is_demo,is_active,is_validated").order("display_name"),
    sb.from("professional_availabilities").select("id,professional_id,weekday,start_time,end_time").order("weekday").order("start_time"),
    sb.from("professional_breaks").select("id,professional_id,weekday,start_time,end_time").order("weekday").order("start_time"),
  ]);
  const people = professionals ?? [];
  const hours = availabilities ?? [];
  const pauses = breaks ?? [];
  return (
    <PageShell title="Horaires et pauses" subtitle="Les horaires définissent les créneaux proposés pour les rendez-vous, en heure de Douala.">
      <div className="flex flex-wrap gap-2"><Link href="/admin/prestations" className="min-h-11 rounded-full bg-blush-100 px-4 py-3 text-sm">Prestations</Link><Link href="/admin/rendez-vous" className="min-h-11 rounded-full bg-blush-100 px-4 py-3 text-sm">Rendez-vous</Link></div>
      {query.status && <p role="status" className={`rounded-xl p-3 text-sm ${query.status === "error" ? "bg-blush-100 text-red-800" : "bg-forest-50 text-forest-900"}`}>
        {query.status === "error" ? "La modification n’a pas été enregistrée. Vérifiez les horaires et la migration Supabase." : query.status === "deleted" ? "Horaire supprimé." : "Horaire enregistré."}
      </p>}
      {error && <p role="alert">Impossible de charger les professionnels : {error.message}</p>}
      <p className="rounded-xl bg-blush-50 p-3 text-sm">Modifier un horaire n’annule pas les rendez-vous déjà confirmés. Vérifiez le calendrier avant de retirer une plage.</p>
      <ul className="space-y-4">
        {people.map((person) => {
          const personHours = hours.filter((row) => row.professional_id === person.id);
          const personBreaks = pauses.filter((row) => row.professional_id === person.id);
          return <li key={person.id} className="rounded-2xl border border-gold-300/60 bg-white p-4">
            <h2 className="text-xl font-semibold">{person.display_name} · {person.job_title}{person.is_demo ? " · démo" : ""}{!person.is_active || !person.is_validated ? " · non publiable" : ""}</h2>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {([["Horaires disponibles", "availability", personHours], ["Pauses récurrentes", "break", personBreaks]] as const).map(([title, kind, rows]) => (
                <section key={kind} className="rounded-xl bg-ivory p-3">
                  <h3 className="font-semibold">{title}</h3>
                  {rows.length ? <ul className="mt-2 space-y-2 text-sm">{rows.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2">
                    <span>{weekdays[row.weekday]} · {String(row.start_time).slice(0, 5)}–{String(row.end_time).slice(0, 5)}</span>
                    <form action={deleteSchedule}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={row.id} /><button className="min-h-10 rounded-full border border-red-300 px-3 text-red-800">Supprimer</button></form>
                  </li>)}</ul> : <p className="mt-2 text-sm">Aucune plage définie.</p>}
                  <form action={saveSchedule} className="mt-3 grid grid-cols-2 gap-2">
                    <input type="hidden" name="kind" value={kind} /><input type="hidden" name="professionalId" value={person.id} />
                    <label className="col-span-2 text-sm">Jour<select className={field} name="weekday" defaultValue="1">{weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label>
                    <label className="text-sm">Début<input className={field} type="time" name="start" required /></label>
                    <label className="text-sm">Fin<input className={field} type="time" name="end" required /></label>
                    <button className="col-span-2 min-h-11 rounded-full bg-forest-700 px-4 text-ivory">Ajouter {kind === "availability" ? "un horaire" : "une pause"}</button>
                  </form>
                </section>
              ))}
            </div>
          </li>;
        })}
      </ul>
      {!people.length && <p>Aucun professionnel enregistré.</p>}
    </PageShell>
  );
}
