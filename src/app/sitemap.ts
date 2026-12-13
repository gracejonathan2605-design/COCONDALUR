import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { getProducts } from "@/lib/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getProducts();
  const base = ["", "/parapharmacie", "/centre", "/offres", "/equipe", "/contact", "/reserver"].map((p) => ({ url: `${SITE.baseUrl}${p}` }));
  const prods = products.isDemo ? [] : products.data.map((p) => ({ url: `${SITE.baseUrl}/produit/${p.slug}` }));
  return [...base, ...prods];
}
