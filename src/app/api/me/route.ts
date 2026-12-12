import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { ADMIN_ROLES, PRO_ROLES } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** État de session minimal pour l'en-tête (affichage uniquement ; les pages protégées revérifient côté serveur). */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const none = { loggedIn: false, admin: false, pro: false };
  if (!isSupabaseConfigured()) return NextResponse.json(none, { headers });
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json(none, { headers });
  const { data } = await sb.from("user_roles").select("role_id").eq("user_id", user.id);
  const roles = (data ?? []).map((r) => r.role_id as string);
  return NextResponse.json({
    loggedIn: true,
    admin: roles.some((r) => r === "super_admin" || ADMIN_ROLES.includes(r)),
    pro: roles.some((r) => PRO_ROLES.includes(r)),
  }, { headers });
}
