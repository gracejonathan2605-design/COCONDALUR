import type { Metadata } from "next";
import { MapPin, Phone, Mail, MessageCircle } from "lucide-react";
import { PageShell } from "@/components/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contact", description: `Ahala – Barrière, Yaoundé. Téléphone et WhatsApp ${SITE.phone}.` };

export default function Page() {
  const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";
  const jsonLd = {
    "@context": "https://schema.org", "@type": "HealthAndBeautyBusiness", name: SITE.name, slogan: SITE.signature,
    telephone: SITE.phoneTel, email: SITE.email, address: { "@type": "PostalAddress", streetAddress: "Ahala – Barrière", addressLocality: "Yaoundé", addressCountry: "CM" },
  };
  return (
    <PageShell title="Contact">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="grid gap-8 md:grid-cols-2">
        <ul className="space-y-4 text-forest-800">
          <li className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-gold-500" />{SITE.address}</li>
          <li className="flex gap-3"><Phone className="h-5 w-5 text-gold-500" /><a href={`tel:${SITE.phoneTel}`}>{SITE.phone}</a></li>
          <li className="flex gap-3"><MessageCircle className="h-5 w-5 text-gold-500" /><a href={SITE.whatsapp}>WhatsApp {SITE.phone}</a></li>
          <li className="flex gap-3"><Mail className="h-5 w-5 text-gold-500" /><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
          <li>Réseaux sociaux : {SITE.social}</li>
          <li>
            <a className="underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Ahala Barrière Yaoundé Cameroun")}`}>Voir sur la carte</a>
          </li>
        </ul>
        <form action={`mailto:${SITE.email}`} method="post" encType="text/plain" className="space-y-3">
          <p className="text-xs text-forest-700/70">Ce formulaire ouvre votre application e-mail. N’y indiquez aucune information de santé.</p>
          <input name="nom" required placeholder="Votre nom" aria-label="Nom" className={field} />
          <input name="email" type="email" required placeholder="Votre e-mail" aria-label="E-mail" className={field} />
          <textarea name="message" required rows={5} placeholder="Votre message" aria-label="Message" className={`${field} py-2`} />
          <button className="min-h-11 rounded-full bg-forest-700 px-6 text-sm font-semibold text-ivory hover:bg-forest-800">Envoyer</button>
        </form>
      </div>
    </PageShell>
  );
}
