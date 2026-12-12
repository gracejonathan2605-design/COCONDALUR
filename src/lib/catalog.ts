import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import * as demo from "@/lib/demo-data";
import type { Category, Product, ServiceItem, Professional } from "@/lib/demo-data";

export type { Category, Product, ServiceItem, Professional };
export type Result<T> = { data: T; isDemo: boolean };

type ProductRow = {
  id: string; slug: string; name: string; brand: string | null; description: string | null;
  price_fcfa: number; compare_at_price_fcfa: number | null; is_new: boolean; is_featured: boolean;
  product_categories: { slug: string } | null; inventory: { quantity: number } | { quantity: number }[] | null;
};

function mapProduct(r: ProductRow): Product {
  const inv = Array.isArray(r.inventory) ? r.inventory[0] : r.inventory;
  return {
    id: r.id, slug: r.slug, name: r.name, brand: r.brand ?? "", description: r.description ?? "",
    categorySlug: r.product_categories?.slug ?? "", priceFcfa: r.price_fcfa,
    compareAtFcfa: r.compare_at_price_fcfa ?? undefined, stock: inv?.quantity ?? 0,
    isNew: r.is_new, isFeatured: r.is_featured,
  };
}

const PRODUCT_SELECT = "id,slug,name,brand,description,price_fcfa,compare_at_price_fcfa,is_new,is_featured,product_categories(slug),inventory(quantity)";

export async function getCategories(): Promise<Result<Category[]>> {
  if (!isSupabaseConfigured()) return { data: demo.CATEGORIES, isDemo: true };
  const sb = await createClient();
  const { data, error } = await sb.from("product_categories").select("id,slug,name").order("sort_order");
  if (error) { logger.error("getCategories", { error: error.message }); return { data: [], isDemo: false }; }
  return { data: data ?? [], isDemo: false };
}

export async function getProducts(): Promise<Result<Product[]>> {
  if (!isSupabaseConfigured()) return { data: demo.PRODUCTS, isDemo: true };
  const sb = await createClient();
  const { data, error } = await sb.from("products").select(PRODUCT_SELECT).eq("is_active", true).eq("is_demo", false).order("name");
  if (error) { logger.error("getProducts", { error: error.message }); return { data: [], isDemo: false }; }
  return { data: (data as unknown as ProductRow[]).map(mapProduct), isDemo: false };
}

export async function getProduct(slug: string): Promise<Result<Product | null>> {
  const all = await getProducts();
  return { data: all.data.find((x) => x.slug === slug) ?? null, isDemo: all.isDemo };
}

export async function getServices(): Promise<Result<ServiceItem[]>> {
  if (!isSupabaseConfigured()) return { data: demo.SERVICES, isDemo: true };
  const sb = await createClient();
  const { data, error } = await sb
    .from("services")
    .select("id,slug,name,description,duration_minutes,price_fcfa,service_categories(kind),professional_services(professional_id)")
    .eq("is_active", true)
    .eq("is_demo", false)
    .order("name");
  if (error) { logger.error("getServices", { error: error.message }); return { data: [], isDemo: false }; }
  type Row = { id: string; slug: string; name: string; description: string | null; duration_minutes: number; price_fcfa: number;
    service_categories: { kind: ServiceItem["group"] } | null; professional_services: { professional_id: string }[] };
  return {
    isDemo: false,
    data: (data as unknown as Row[]).map((r) => ({
      id: r.id, slug: r.slug, name: r.name, description: r.description ?? "",
      durationMinutes: r.duration_minutes, priceFcfa: r.price_fcfa,
      group: r.service_categories?.kind ?? "aesthetic",
      professionalIds: r.professional_services.map((p) => p.professional_id),
    })),
  };
}

export async function getProfessionals(): Promise<Result<Professional[]>> {
  if (!isSupabaseConfigured()) return { data: demo.PROFESSIONALS, isDemo: true };
  const sb = await createClient();
  const { data, error } = await sb.from("professionals").select("id,display_name,job_title,specialties,bio").eq("is_validated", true).eq("is_active", true).eq("is_demo", false).order("display_name");
  if (error) { logger.error("getProfessionals", { error: error.message }); return { data: [], isDemo: false }; }
  return {
    isDemo: false,
    data: (data ?? []).map((r) => ({ id: r.id, name: r.display_name, title: r.job_title, specialties: r.specialties ?? [], bio: r.bio ?? "" })),
  };
}
