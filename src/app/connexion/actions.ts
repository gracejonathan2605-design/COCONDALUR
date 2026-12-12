"use server";

import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { ADMIN_ROLES, PRO_ROLES } from "@/lib/auth";

export type AuthState = { message: string | null };

function frError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Adresse e-mail non confirmée. Vérifiez votre boîte de réception.";
  if (m.includes("already registered")) return "Un compte existe déjà avec cet e-mail.";
  if (m.includes("rate limit")) return "Trop de tentatives. Réessayez dans quelques minutes.";
  if (m.includes("password")) return "Mot de passe invalide (8 caractères minimum).";
  return `Erreur : ${message}`;
}

/** Connexion ou inscription côté serveur : les cookies de session sont posés par la réponse du serveur. */
export async function authenticate(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured()) return { message: "Connexion indisponible : le service n’est pas configuré sur le serveur." };
  const mode = String(formData.get("mode") ?? "login");
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!email || password.length < 8) return { message: "Saisissez un e-mail et un mot de passe de 8 caractères minimum." };

  let target = "/compte";
  try {
    const sb = await createClient();
    if (mode === "signup") {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) return { message: frError(error.message) };
      if (!data.session) return { message: "Compte créé. Vérifiez votre e-mail pour confirmer l’inscription." };
    } else {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) return { message: frError(error.message) };
      const { data: rows } = await sb.from("user_roles").select("role_id").eq("user_id", data.user.id);
      const ids = (rows ?? []).map((r) => r.role_id as string);
      if (ids.some((r) => r === "super_admin" || ADMIN_ROLES.includes(r))) target = "/admin";
      else if (ids.some((r) => PRO_ROLES.includes(r))) target = "/pro";
    }
  } catch (err) {
    return { message: `Erreur inattendue : ${err instanceof Error ? err.message : "inconnue"}` };
  }
  redirect(target);
}
