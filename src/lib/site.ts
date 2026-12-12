export const SITE = {
  name: "COCON d’ALUR",
  signature: "COCON d’ALUR, la maison du bien-être.",
  baseUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  address: "Ahala – Barrière, Yaoundé, à 50 mètres du Centre de visite technique, près du collège Diderot",
  phone: "680 612 823",
  phoneTel: "+237680612823",
  whatsapp: "https://wa.me/237680612823",
  email: "cocondalur@gmail.com",
  social: "@cocondalur",
  timezone: "Africa/Douala",
  currency: "FCFA",
} as const;

export const NAV = [
  { href: "/parapharmacie", label: "Parapharmacie" },
  { href: "/centre", label: "Centre de bien-être" },
  { href: "/equipe", label: "Équipe" },
  { href: "/contact", label: "Contact" },
];
