import Link from "next/link";
import { ArrowUpRight, MapPin, Phone, Mail } from "lucide-react";
import { SITE } from "@/lib/site";
import { Lotus } from "./lotus";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__grid">
        <div>
          <div className="site-footer__brand"><Lotus className="h-8 w-8" /><span className="site-footer__brand-name">COCON d’ALUR</span></div>
          <p className="site-footer__tagline">{SITE.signature}</p>
          <a className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-[10px] font-semibold uppercase tracking-[0.1em] text-ivory transition hover:border-gold-300 hover:text-gold-300" href={SITE.whatsapp} target="_blank" rel="noreferrer">Échangeons sur WhatsApp <ArrowUpRight className="h-4 w-4" /></a>
        </div>
        <ul className="site-footer__links">
          <li className="site-footer__contact"><MapPin />{SITE.address}</li>
          <li className="site-footer__contact"><Phone /><span><a href={`tel:${SITE.phoneTel}`}>{SITE.phone}</a> · <a href={SITE.whatsapp}>WhatsApp</a></span></li>
          <li className="site-footer__contact"><Mail /><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
          <li>Instagram · {SITE.social}</li>
        </ul>
        <ul className="site-footer__links">
          <li><Link href="/parapharmacie">La parapharmacie</Link></li>
          <li><Link href="/centre">Le centre de bien-être</Link></li>
          <li><Link href="/contact">Nous contacter</Link></li>
          <li><Link href="/equipe/connexion">Espace équipe</Link></li>
          <li className="pt-2"><Link href="/legal/confidentialite">Confidentialité</Link></li>
          <li><Link href="/legal/cgv">Conditions de vente</Link></li>
          <li><Link href="/legal/reservation">Conditions de réservation</Link></li>
        </ul>
      </div>
      <div className="site-footer__bottom">© {new Date().getFullYear()} COCON d’ALUR · La maison du bien-être à Yaoundé</div>
    </footer>
  );
}
