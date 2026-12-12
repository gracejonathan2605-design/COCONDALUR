import { isStrictProduction, missingProductionEnvironment } from "@/lib/runtime-config";

/** Blocks a production server from serving demo-only catalogs or running without Supabase. */
export async function register() {
  if (!isStrictProduction() || process.env.NEXT_PHASE === "phase-production-build") return;

  const missing = missingProductionEnvironment();
  if (missing.length) {
    throw new Error(`Production startup blocked. Missing required environment variables: ${missing.join(", ")}`);
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    throw new Error("Production readiness checks require the Node.js runtime.");
  }

  const { createAdminClient } = await import("@/lib/supabase/admin");
  const sb = createAdminClient();
  const [products, services, professionals] = await Promise.all([
    sb.from("products").select("id", { count: "exact", head: true }).eq("is_active", true).eq("is_demo", false),
    sb.from("services").select("id", { count: "exact", head: true }).eq("is_active", true).eq("is_demo", false),
    sb.from("professionals").select("id", { count: "exact", head: true }).eq("is_active", true).eq("is_validated", true).eq("is_demo", false),
  ]);

  const failed = [products.error, services.error, professionals.error].some(Boolean);
  if (failed) {
    console.error("[readiness] Vérification du catalogue Supabase impossible ; appliquez les migrations et vérifiez la connexion.");
    return;
  }
  if (!products.count || !services.count || !professionals.count) {
    console.warn("[readiness] Aucun produit, prestation ou professionnel actif, validé et non-démo : le catalogue public sera vide jusqu'à leur création dans /admin.");
  }
}
