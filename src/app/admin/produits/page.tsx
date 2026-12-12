import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { ADMIN_ROLES, requireStaff } from "@/lib/auth";
import { formatFcfa } from "@/lib/format";

export const metadata: Metadata = { title: "Produits et stock", robots: { index: false } };

export default async function Page() {
  const { sb } = await requireStaff(ADMIN_ROLES);
  const { data, error } = await sb.from("products").select("id,name,price_fcfa,is_active,inventory(quantity,low_stock_threshold)").order("name").limit(200);
  return (
    <PageShell title="Produits et stock" subtitle="Lecture seule pour l’instant : l’édition des produits (CRUD, photos) n’est pas encore intégrée.">
      {error && <p role="alert">{error.message}</p>}
      <ul className="space-y-2 text-sm">
        {(data ?? []).map((p) => {
          const inv = Array.isArray(p.inventory) ? p.inventory[0] : p.inventory;
          const low = inv && inv.quantity <= inv.low_stock_threshold;
          return <li key={p.id} className="rounded-xl border border-gold-300/60 bg-white p-3">{p.name} · {formatFcfa(p.price_fcfa)} · stock {inv?.quantity ?? "—"}{low ? " ⚠ bas" : ""}{p.is_active ? "" : " · désactivé"}</li>;
        })}
      </ul>
    </PageShell>
  );
}
