import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { PageShell } from "@/components/ui";
import { ADMIN_ROLES, requireStaff } from "@/lib/auth";
import { formatFcfa } from "@/lib/format";

export const metadata: Metadata = { title: "Commandes", robots: { index: false } };

const NEXT = ["preparing", "ready", "shipped", "delivered", "cancelled"];

async function setStatus(formData: FormData) {
  "use server";
  const { sb } = await requireStaff(ADMIN_ROLES);
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!NEXT.includes(status)) return;
  // La base refuse "paid" et toute progression d'une commande non payée.
  await sb.rpc("admin_set_order_status", { p_order: id, p_status: status });
  revalidatePath("/admin/commandes");
}

export default async function Page() {
  const { sb } = await requireStaff(ADMIN_ROLES);
  const { data: orders } = await sb.from("orders").select("id,reference,status,total_fcfa,delivery_method,contact_phone,created_at").order("created_at", { ascending: false }).limit(100);
  return (
    <PageShell title="Commandes" subtitle="« Payée » n’est attribué que par la vérification serveur du prestataire.">
      <ul className="space-y-2">
        {(orders ?? []).map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-300/60 bg-white p-3 text-sm">
            <span><strong>{o.reference}</strong> · {formatFcfa(o.total_fcfa)} · {o.delivery_method} · {o.status}</span>
            <form action={setStatus} className="flex gap-2">
              <input type="hidden" name="id" value={o.id} />
              <select name="status" className="min-h-10 rounded-lg border px-2" aria-label="Nouveau statut">{NEXT.map((s) => <option key={s}>{s}</option>)}</select>
              <button className="min-h-10 rounded-full bg-forest-700 px-4 text-ivory">Mettre à jour</button>
            </form>
          </li>
        ))}
        {(orders ?? []).length === 0 && <li>Aucune commande.</li>}
      </ul>
    </PageShell>
  );
}
