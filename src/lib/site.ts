export const SITE = {
  name: "COCON d’ALUR",
  signature: "COCON d’ALUR, la maison du bien-être.",
  baseUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  address: "Ahala / Barrière, Yaoundé (à 50 m du collège Diderot)",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Ahala%20Barriere%20Yaounde%20College%20Diderot%20Cameroun",
  phone: "680 612 823",
  phoneTel: "+237680612823",
  whatsapp: "https://wa.me/237680612823",
  email: "cocondalur@gmail.com",
  social: "@cocondalur",
  instagramUrl: "https://www.instagram.com/cocondalur/",
  facebookUrl: "https://www.facebook.com/cocondalur/",
  timezone: "Africa/Douala",
  currency: "FCFA",
} as const;

export const NAV = [
  { href: "/parapharmacie", label: "Parapharmacie" },
  { href: "/centre", label: "Centre de bien-être" },
  { href: "/offres", label: "Offres & cadeaux" },
  { href: "/equipe", label: "Équipe" },
  { href: "/contact", label: "Contact" },
];
