import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { isStrictProduction } from "@/lib/runtime-config";

export function isSupabaseConfigured(): boolean {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
  if (!configured && isStrictProduction()) {
    throw new Error("Supabase must be configured before production can serve requests.");
  }
  return configured;
}

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Appelé depuis un Server Component : le rafraîchissement de session est géré par le proxy.
          }
        },
      },
    },
  );
}
