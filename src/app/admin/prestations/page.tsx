import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { formatDuration, formatFcfa } from "@/lib/format";
import { saveService } from "./actions";

export const metadata: Metadata = { title: "Prestations", robots: { index: false } };

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";
const kinds: Record<string, string> = { aesthetic: "Esthétique", nutrition: "Nutrition", physiotherapy: "Kinésithérapie", workshop: "Atelier" };

function ServiceForm({ service, categories, professionals }: {
  service?: {
    id: string; category_id: string; slug: string; name: string; description: string | null;
    duration_minutes: number; prep_minutes: number; price_fcfa: number; is_active: boolean; is_demo: boolean;
    professional_services: { professional_id: string }[];
  };
  categories: { id: string; name: string; kind: string }[];
  professionals: { id: string; display_name: string; job_title: string }[];
}) {
  const selected = new Set(service?.professional_services.map((item) => item.professional_id) ?? []);
  return (
    <form action={saveService} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={service?.id ?? ""} />
      <label className="text-sm">Nom<input className={field} name="name" defaultValue={service?.name.replace(/^\[DÉMO\]\s*/, "")} required minLength={2} maxLength={120} /></label>
      <label className="text-sm">Identifiant URL<input className={field} name="slug" defaultValue={service?.slug ?? ""} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <label className="text-sm">Catégorie<select className={field} name="categoryId" defaultValue={service?.category_id ?? categories[0]?.id ?? ""} required>
        {categories.map((category) => <option key={category.id} value={category.id}>{category.name} · {kinds[category.kind] ?? category.kind}</option>)}
      </select></label>
      <label className="text-sm">Prix (FCFA)<input className={field} name="price" type="number" min="0" step="1" defaultValue={service?.price_fcfa ?? 0} required /></label>
      <label className="text-sm">Durée (minutes)<input className={field} name="duration" type="number" min="5" max="480" step="5" defaultValue={service?.duration_minutes ?? 60} required /></label>
      <label className="text-sm">Préparation après soin (minutes)<input className={field} name="prep" type="number" min="0" max="240" step="5" defaultValue={service?.prep_minutes ?? 0} required /></label>
      <label className="text-sm sm:col-span-2">Description<textarea className={`${field} min-h-24 py-2`} name="description" defaultValue={service?.description ?? ""} maxLength={1200} /></label>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">Professionnels affectés</legend>
        {professionals.length === 0 ? <p className="mt-2 text-sm">Aucun professionnel réel, actif et validé n’est disponible.</p> : (
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {professionals.map((person) => <label key={person.id} className="flex min-h-11 items-center gap-2 rounded-xl border border-gold-300/60 px-3 text-sm">
              <input type="checkbox" name="professionalIds" value={person.id} defaultChecked={selected.has(person.id)} />
              {person.display_name} · {person.job_title}
            </label>)}
          </div>
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2">
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={service ? service.is_active && !service.is_demo : false} /> Publier</label>
        <button disabled={!categories.length} className="min-h-11 rounded-full bg-forest-700 px-5 text-ivory">{service ? "Enregistrer" : "Créer la prestation"}</button>
      </div>
      {service?.is_demo && <p className="text-xs text-forest-700 sm:col-span-2">En enregistrant, cette ligne sort du mode démo. Elle reste en brouillon tant que « Publier » n’est pas coché.</p>}
    </form>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ sb }, query] = await Promise.all([requireStaff(["wellness_manager"]), searchParams]);
  const [{ data: services, error }, { data: categories }, { data: professionals }] = await Promise.all([
    sb.from("services").select("id,category_id,slug,name,description,duration_minutes,prep_minutes,price_fcfa,is_active,is_demo,professional_services(professional_id)").order("name"),
    sb.from("service_categories").select("id,name,kind").eq("is_active", true).order("sort_order"),
    sb.from("professionals").select("id,display_name,job_title").eq("is_active", true).eq("is_validated", true).eq("is_demo", false).order("display_name"),
  ]);
  const availableCategories = categories ?? [];
  const availableProfessionals = professionals ?? [];
  return (
    <PageShell title="Prestations" subtitle="Gérez les tarifs, durées, publications et professionnels associés.">
      <div className="flex flex-wrap gap-2"><Link href="/admin/produits" className="min-h-11 rounded-full bg-blush-100 px-4 py-3 text-sm">Produits et stock</Link><Link href="/admin/planning" className="min-h-11 rounded-full bg-blush-100 px-4 py-3 text-sm">Horaires</Link></div>
      {query.status && <p role="status" className={`rounded-xl p-3 text-sm ${query.status === "error" ? "bg-blush-100 text-red-800" : "bg-forest-50 text-forest-900"}`}>
        {query.status === "error" ? "La modification n’a pas été enregistrée. Vérifiez les champs, les affectations et la migration 0005." : "Modification enregistrée."}
      </p>}
      {error && <p role="alert">Impossible de charger les prestations : {error.message}</p>}
      <details className="rounded-2xl border border-gold-300/60 bg-white p-4">
        <summary className="cursor-pointer text-lg font-semibold">Ajouter une prestation réelle</summary>
        {!availableCategories.length ? <p className="mt-3 text-sm">Ajoutez une catégorie de prestation dans Supabase avant de créer une prestation.</p> : <div className="mt-4"><ServiceForm categories={availableCategories} professionals={availableProfessionals} /></div>}
      </details>
      <ul className="space-y-3">
        {(services ?? []).map((service) => {
          return <li key={service.id} className="rounded-2xl border border-gold-300/60 bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <strong>{service.name}</strong><span className="text-sm">{formatDuration(service.duration_minutes)} · {formatFcfa(service.price_fcfa)} · {service.is_demo ? "démo masquée" : service.is_active ? "publiée" : "brouillon"}</span>
            </div>
            <details><summary className="min-h-11 cursor-pointer py-3 text-forest-700">Modifier la prestation</summary>
              <div className="mt-3"><ServiceForm service={service} categories={availableCategories} professionals={availableProfessionals} /></div>
            </details>
          </li>;
        })}
      </ul>
    </PageShell>
  );
}
