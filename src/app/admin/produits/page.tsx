import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";
import { ADMIN_ROLES, requireStaff } from "@/lib/auth";
import { formatFcfa } from "@/lib/format";
import { saveProduct, saveStock } from "./actions";

export const metadata: Metadata = { title: "Produits et stock", robots: { index: false } };

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ sb, roles }, query] = await Promise.all([requireStaff(ADMIN_ROLES), searchParams]);
  const [{ data, error }, { data: categories }] = await Promise.all([
    sb.from("products").select("id,category_id,slug,name,brand,description,price_fcfa,is_active,is_featured,is_new,is_demo,inventory(quantity,low_stock_threshold)").order("name").limit(200),
    sb.from("product_categories").select("id,name").eq("is_active", true).order("sort_order"),
  ]);
  const canEditCatalog = roles.includes("super_admin") || roles.includes("pharmacy_manager");
  const canEditStock = roles.includes("super_admin") || roles.includes("pharmacy_manager") || roles.includes("stock_manager");
  return (
    <PageShell title="Produits et stock" subtitle="Modifiez le catalogue et les quantités avec les permissions de votre rôle.">
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/prestations" className="min-h-11 rounded-full bg-blush-100 px-4 py-3 text-sm">Prestations</Link>
        <Link href="/admin/planning" className="min-h-11 rounded-full bg-blush-100 px-4 py-3 text-sm">Horaires</Link>
      </div>
      {query.status && <p role="status" className={`rounded-xl p-3 text-sm ${query.status === "error" ? "bg-blush-100 text-red-800" : "bg-forest-50 text-forest-900"}`}>
        {query.status === "error" ? "La modification n’a pas été enregistrée. Vérifiez les champs, vos droits et les migrations Supabase." : "Modification enregistrée."}
      </p>}
      {error && <p role="alert">{error.message}</p>}
      {canEditCatalog && (
        <details className="rounded-2xl border border-gold-300/60 bg-white p-4">
          <summary className="cursor-pointer text-lg font-semibold">Ajouter un produit réel</summary>
          {!categories?.length ? <p className="mt-3 text-sm">Ajoutez d’abord une catégorie de produits dans Supabase.</p> : (
            <form action={saveProduct} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value="" />
              <label className="text-sm">Nom<input className={field} name="name" required minLength={2} maxLength={120} /></label>
              <label className="text-sm">Identifiant URL<input className={field} name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="creme-hydratante" /></label>
              <label className="text-sm">Catégorie<select className={field} name="categoryId" required>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="text-sm">Prix (FCFA)<input className={field} name="price" type="number" min="0" step="1" required /></label>
              <label className="text-sm">Marque<input className={field} name="brand" maxLength={100} /></label>
              <label className="text-sm">Stock de départ<input className={field} name="initialQuantity" type="number" min="0" step="1" defaultValue="0" required /></label>
              <label className="text-sm sm:col-span-2">Description<textarea className={`${field} min-h-24 py-2`} name="description" maxLength={1200} /></label>
              <label className="text-sm">Seuil de stock bas<input className={field} name="lowStockThreshold" type="number" min="0" step="1" defaultValue="5" required /></label>
              <div className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2">
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked /> Publier</label>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="featured" /> À la une</label>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="isNew" /> Nouveauté</label>
                <button className="min-h-11 rounded-full bg-forest-700 px-5 text-ivory">Créer le produit</button>
              </div>
            </form>
          )}
        </details>
      )}
      <ul className="space-y-3 text-sm">
        {(data ?? []).map((p) => {
          const inv = Array.isArray(p.inventory) ? p.inventory[0] : p.inventory;
          const low = inv && inv.quantity <= inv.low_stock_threshold;
          return <li key={p.id} className="rounded-2xl border border-gold-300/60 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{p.name}</strong><span>{formatFcfa(p.price_fcfa)} · stock {inv?.quantity ?? "—"}{low ? " · stock bas" : ""}{p.is_demo ? " · démo masquée" : p.is_active ? " · publiée" : " · brouillon"}</span>
            </div>
            {canEditCatalog && (
              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer py-3 text-forest-700">Modifier le produit</summary>
                <form action={saveProduct} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={p.id} />
                  <label className="text-sm">Nom<input className={field} name="name" defaultValue={p.name.replace(/^\[DÉMO\]\s*/, "")} required minLength={2} maxLength={120} /></label>
                  <label className="text-sm">Identifiant URL<input className={field} name="slug" defaultValue={p.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
                  <label className="text-sm">Catégorie<select className={field} name="categoryId" defaultValue={p.category_id ?? ""} required>{(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                  <label className="text-sm">Prix (FCFA)<input className={field} name="price" type="number" min="0" step="1" defaultValue={p.price_fcfa} required /></label>
                  <label className="text-sm">Marque<input className={field} name="brand" defaultValue={p.brand ?? ""} maxLength={100} /></label>
                  <label className="text-sm sm:col-span-2">Description<textarea className={`${field} min-h-24 py-2`} name="description" defaultValue={p.description ?? ""} maxLength={1200} /></label>
                  <div className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2">
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={p.is_active && !p.is_demo} /> Publier</label>
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="featured" defaultChecked={p.is_featured} /> À la une</label>
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="isNew" defaultChecked={p.is_new} /> Nouveauté</label>
                    <button className="min-h-11 rounded-full bg-forest-700 px-5 text-ivory">Enregistrer</button>
                  </div>
                </form>
              </details>
            )}
            {canEditStock && (
              <form action={saveStock} className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <input type="hidden" name="productId" value={p.id} />
                <label className="text-sm">Quantité<input className={field} name="quantity" type="number" min="0" step="1" defaultValue={inv?.quantity ?? 0} required /></label>
                <label className="text-sm">Alerte stock bas<input className={field} name="threshold" type="number" min="0" step="1" defaultValue={inv?.low_stock_threshold ?? 5} required /></label>
                <button className="min-h-11 rounded-full border border-forest-700 px-5 text-forest-800">Mettre à jour le stock</button>
              </form>
            )}
          </li>;
        })}
      </ul>
    </PageShell>
  );
}
