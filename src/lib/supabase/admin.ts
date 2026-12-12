import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Clé service_role : serveur uniquement (webhooks, tâches d'administration). Ne jamais importer côté client. */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service role non configuré");
  return createClient(url, key, { auth: { persistSession: false } });
}
