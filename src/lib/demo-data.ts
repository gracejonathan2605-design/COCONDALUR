/**
 * DONNÉES DE DÉMO — affichées uniquement quand Supabase n'est pas configuré.
 * Aucun produit, prix, prestation, horaire ou professionnel ci-dessous n'est réel :
 * tout doit être remplacé par la direction via le back-office.
 */
export const DEMO_LABEL = "[DÉMO]";

export type Category = { id: string; slug: string; name: string; parentSlug?: string };
export type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  categorySlug: string;
  priceFcfa: number;
  compareAtFcfa?: number;
  stock: number;
  description: string;
  isNew?: boolean;
  isFeatured?: boolean;
};
export type ServiceItem = {
  id: string;
  slug: string;
  name: string;
  group: "aesthetic" | "nutrition" | "physiotherapy" | "workshop";
  durationMinutes: number;
  priceFcfa: number;
  description: string;
  professionalIds: string[];
};
export type Professional = {
  id: string;
  name: string;
  title: string;
  specialties: string[];
  bio: string;
};

export const CATEGORIES: Category[] = [
  { id: "c1", slug: "dermocosmetique", name: "Dermocosmétique" },
  { id: "c2", slug: "soins-du-visage", name: "Soins du visage" },
  { id: "c3", slug: "soins-du-corps", name: "Soins du corps" },
  { id: "c4", slug: "soins-capillaires", name: "Soins capillaires" },
  { id: "c5", slug: "hygiene-et-bien-etre", name: "Hygiène et bien-être" },
  { id: "c6", slug: "nutrition", name: "Nutrition" },
  { id: "c7", slug: "puericulture", name: "Puériculture" },
];

const p = (
  n: number,
  name: string,
  categorySlug: string,
  priceFcfa: number,
  extra: Partial<Product> = {},
): Product => ({
  id: `demo-p${n}`,
  slug: `demo-produit-${n}`,
  name: `${DEMO_LABEL} ${name}`,
  brand: "Marque démo",
  categorySlug,
  priceFcfa,
  stock: 20,
  description: "Produit de démonstration. Description et conseils d'utilisation à valider par la direction avant publication.",
  ...extra,
});

export const PRODUCTS: Product[] = [
  p(1, "Crème hydratante visage", "soins-du-visage", 1000, { isFeatured: true }),
  p(2, "Sérum éclat", "soins-du-visage", 2000, { isNew: true }),
  p(3, "Lait corps nourrissant", "soins-du-corps", 1500, { compareAtFcfa: 2000 }),
  p(4, "Huile capillaire", "soins-capillaires", 1200, { isFeatured: true }),
  p(5, "Gel nettoyant doux", "hygiene-et-bien-etre", 800, { stock: 3 }),
  p(6, "Complément alimentaire", "nutrition", 2500, { isNew: true }),
  p(7, "Crème change bébé", "puericulture", 900),
  p(8, "Soin dermocosmétique", "dermocosmetique", 3000, { isFeatured: true, stock: 0 }),
];

export const PROFESSIONALS: Professional[] = [
  { id: "demo-pro1", name: `${DEMO_LABEL} Esthéticienne`, title: "Esthéticienne", specialties: ["Soins du visage", "Soins du corps"], bio: "Profil de démonstration, à remplacer par un professionnel validé par l'administration." },
  { id: "demo-pro2", name: `${DEMO_LABEL} Kinésithérapeute`, title: "Kinésithérapeute", specialties: ["Consultation"], bio: "Profil de démonstration, qualifications à faire valider." },
  { id: "demo-pro3", name: `${DEMO_LABEL} Nutritionniste`, title: "Nutritionniste", specialties: ["Suivi nutritionnel"], bio: "Profil de démonstration. Présenté seulement si ce poste est réellement pourvu." },
];

const s = (
  n: number,
  name: string,
  group: ServiceItem["group"],
  durationMinutes: number,
  priceFcfa: number,
  professionalIds: string[],
): ServiceItem => ({
  id: `demo-s${n}`,
  slug: `demo-prestation-${n}`,
  name: `${DEMO_LABEL} ${name}`,
  group,
  durationMinutes,
  priceFcfa,
  description: "Prestation de démonstration : durée, tarif et description à définir par la direction.",
  professionalIds,
});

export const SERVICES: ServiceItem[] = [
  s(1, "Soin du visage", "aesthetic", 60, 5000, ["demo-pro1"]),
  s(2, "Massage", "aesthetic", 60, 6000, ["demo-pro1"]),
  s(3, "Pédicure", "aesthetic", 45, 3000, ["demo-pro1"]),
  s(4, "Consultation nutritionnelle", "nutrition", 45, 7000, ["demo-pro3"]),
  s(5, "Consultation de kinésithérapie", "physiotherapy", 45, 10000, ["demo-pro2"]),
];

export const GROUP_LABEL: Record<ServiceItem["group"], string> = {
  aesthetic: "Soins esthétiques",
  nutrition: "Nutrition",
  physiotherapy: "Kinésithérapie",
  workshop: "Ateliers et conseils",
};

/** Plages de démo : lundi–vendredi 09:00–17:00, pause 12:30–13:30. */
export const DEMO_SCHEDULE = {
  weekdays: [1, 2, 3, 4, 5],
  start: "09:00",
  end: "17:00",
  breaks: [{ start: "12:30", end: "13:30" }],
};
