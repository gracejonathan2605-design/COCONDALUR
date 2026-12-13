import type { Metadata } from "next";
import Image from "next/image";
import { MapPin, Phone, Mail, MessageCircle, ArrowUpRight } from "lucide-react";
import { ButtonLink, PageShell } from "@/components/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contact", description: "Ahala / Barrière, Yaoundé. Téléphone et WhatsApp " + SITE.phone + "." };

export default function Page() {
  const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";
  const jsonLd = {
    "@context": "https://schema.org", "@type": "HealthAndBeautyBusiness", name: SITE.name, slogan: SITE.signature,
    telephone: SITE.phoneTel, email: SITE.email, address: { "@type": "PostalAddress", streetAddress: "Ahala / Barrière, à 50 m du collège Diderot", addressLocality: "Yaoundé", addressCountry: "CM" },
  };
  return (
    <PageShell title="Nous rendre visite" subtitle="COCON d’ALUR vous accueille à Ahala / Barrière, à Yaoundé. Écrivez-nous ou appelez-nous avant votre venue.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="contact-layout">
        <section className="contact-card">
          <span className="contact-card__eyebrow">Ahala · Barrière · Yaoundé</span>
          <h2>Parlons de votre prochain moment de bien-être.</h2>
          <ul className="contact-details">
            <li><MapPin /><a href={SITE.mapUrl} target="_blank" rel="noreferrer">{SITE.address}<span>Ouvrir l’itinéraire <ArrowUpRight /></span></a></li>
            <li><Phone /><a href={"tel:" + SITE.phoneTel}>{SITE.phone}<span>Appeler COCON d’ALUR</span></a></li>
            <li><MessageCircle /><a href={SITE.whatsapp} target="_blank" rel="noreferrer">WhatsApp {SITE.phone}<span>Échanger avec l’équipe</span></a></li>
            <li><Mail /><a href={"mailto:" + SITE.email}>{SITE.email}<span>Nous écrire par e-mail</span></a></li>
          </ul>
          <div className="contact-social">
            <span>Retrouvez-nous</span>
            <a href={SITE.facebookUrl} target="_blank" rel="noreferrer" aria-label={"Facebook " + SITE.social}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.7 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.6V3.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.4v3.1h2.8v8h3.5z" /></svg> Facebook</a>
            <a href={SITE.instagramUrl} target="_blank" rel="noreferrer" aria-label={"Instagram " + SITE.social}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.4" y="3.4" width="17.2" height="17.2" rx="5" fill="none" stroke="currentColor" strokeWidth="1.7" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.7" /><circle cx="17.5" cy="6.7" r=".8" fill="currentColor" /></svg> Instagram · {SITE.social}</a>
          </div>
          <ButtonLink href="/offres" variant="outline">Voir les offres & cartes cadeaux</ButtonLink>
        </section>
        <form action={"mailto:" + SITE.email} method="post" encType="text/plain" className="contact-form">
          <span className="contact-card__eyebrow">Un mot pour nous</span>
          <h2>Envoyez-nous un message</h2>
          <p className="text-xs text-forest-700/70">Ce formulaire ouvre votre application e-mail. N’y indiquez aucune information de santé.</p>
          <input name="nom" required placeholder="Votre nom" aria-label="Nom" className={field} />
          <input name="email" type="email" required placeholder="Votre e-mail" aria-label="E-mail" className={field} />
          <textarea name="message" required rows={5} placeholder="Votre message" aria-label="Message" className={field + " py-2"} />
          <button className="min-h-11 rounded-full bg-forest-700 px-6 text-sm font-semibold text-ivory hover:bg-forest-800">Préparer mon e-mail</button>
        </form>
      </div>
      <figure className="contact-poster">
        <Image src="/offres/coordonnees-et-univers.webp" width={1536} height={1024} alt="Affiche COCON d’ALUR présentant l’adresse à Ahala / Barrière, le téléphone, l’e-mail, les réseaux sociaux, la parapharmacie et le centre de bien-être." />
        <figcaption>Les coordonnées et les univers COCON d’ALUR, tels que présentés sur notre affiche.</figcaption>
      </figure>
    </PageShell>
  );
}
