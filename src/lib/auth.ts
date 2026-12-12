import "server-only";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

/** Retourne le client Supabase et les rôles de l'utilisateur, ou redirige. La RLS reste l'autorité finale. */
export async function requireStaff(allowed: string[]) {
  if (!isSupabaseConfigured()) redirect("/connexion");
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/connexion");
  const { data } = await sb.from("user_roles").select("role_id").eq("user_id", user.id);
  const roles = (data ?? []).map((r) => r.role_id as string);
  if (!roles.some((r) => r === "super_admin" || allowed.includes(r))) redirect("/acces-refuse");
  return { sb, user, roles };
}

export const ADMIN_ROLES = ["direction", "pharmacy_manager", "wellness_manager", "stock_manager"];
export const PRO_ROLES = ["esthetician", "physiotherapist", "nutritionist"];
