import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, MapPin, Phone, Mail } from "lucide-react";
import { SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__grid">
        <div>
          <div className="site-footer__brand"><Image src="/brand/cocon-logo.webp" width={1080} height={720} alt="COCON d’ALUR, la maison du bien-être." /></div>
          <p className="site-footer__tagline">{SITE.signature}</p>
          <a className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-[10px] font-semibold uppercase tracking-[0.1em] text-ivory transition hover:border-gold-300 hover:text-gold-300" href={SITE.whatsapp} target="_blank" rel="noreferrer">Échangeons sur WhatsApp <ArrowUpRight className="h-4 w-4" /></a>
        </div>
        <ul className="site-footer__links">
          <li className="site-footer__contact"><MapPin /><a href={SITE.mapUrl} target="_blank" rel="noreferrer">{SITE.address} · Voir le plan</a></li>
          <li className="site-footer__contact"><Phone /><span><a href={`tel:${SITE.phoneTel}`}>{SITE.phone}</a> · <a href={SITE.whatsapp}>WhatsApp</a></span></li>
          <li className="site-footer__contact"><Mail /><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
          <li className="site-footer__social">
            <span>Facebook & Instagram · {SITE.social}</span>
            <a href={SITE.facebookUrl} target="_blank" rel="noreferrer" aria-label={`Facebook ${SITE.social}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.7 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.6V3.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.4v3.1h2.8v8h3.5z" /></svg></a>
            <a href={SITE.instagramUrl} target="_blank" rel="noreferrer" aria-label={`Instagram ${SITE.social}`}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.4" y="3.4" width="17.2" height="17.2" rx="5" fill="none" stroke="currentColor" strokeWidth="1.7" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.7" /><circle cx="17.5" cy="6.7" r=".8" fill="currentColor" /></svg></a>
          </li>
        </ul>
        <ul className="site-footer__links">
          <li><Link href="/parapharmacie">La parapharmacie</Link></li>
          <li><Link href="/centre">Le centre de bien-être</Link></li>
          <li><Link href="/offres">Offres & cartes cadeaux</Link></li>
          <li><Link href="/contact">Nous contacter</Link></li>
          <li className="pt-2"><Link href="/legal/confidentialite">Confidentialité</Link></li>
          <li><Link href="/legal/cgv">Conditions de vente</Link></li>
          <li><Link href="/legal/reservation">Conditions de réservation</Link></li>
        </ul>
      </div>
      <div className="site-footer__bottom">© {new Date().getFullYear()} COCON d’ALUR · La maison du bien-être à Yaoundé</div>
    </footer>
  );
}
