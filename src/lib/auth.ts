import "server-only";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Rôles d'un utilisateur déjà authentifié (getUser a validé le jeton).
 * Lecture via la RLS ; si elle échoue ou renvoie vide, repli sur la clé service_role (serveur uniquement)
 * pour ne pas refuser un compte légitime à cause d'une lecture bloquée.
 */
export async function getRoles(sb: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<string[]> {
  const { data, error } = await sb.from("user_roles").select("role_id").eq("user_id", userId);
  let roles = (data ?? []).map((r) => String(r.role_id).trim().toLowerCase());
  if (error) console.error("[auth] lecture user_roles (RLS) échouée :", error.message);
  if (roles.length <= 1 && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { data: d2, error: e2 } = await createAdminClient().from("user_roles").select("role_id").eq("user_id", userId);
      if (e2) console.error("[auth] lecture user_roles (service) échouée :", e2.message);
      else roles = (d2 ?? []).map((r) => String(r.role_id).trim().toLowerCase());
    } catch (e) {
      console.error("[auth] repli service_role impossible :", e);
    }
  }
  return roles;
}

/** Retourne le client Supabase et les rôles de l'utilisateur, ou redirige. La RLS reste l'autorité finale. */
export async function requireStaff(allowed: string[]) {
  if (!isSupabaseConfigured()) redirect("/equipe/connexion");
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/equipe/connexion");
  const roles = await getRoles(sb, user.id);
  if (!roles.some((r) => r === "super_admin" || allowed.includes(r))) redirect("/acces-refuse");
  return { sb, user, roles };
}

export const ADMIN_ROLES = ["direction", "pharmacy_manager", "wellness_manager", "stock_manager"];
export const PRO_ROLES = ["esthetician", "physiotherapist", "nutritionist"];
