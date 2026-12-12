import Link from "next/link";
import { MapPin, Phone, Mail } from "lucide-react";
import { SITE } from "@/lib/site";
import { Lotus } from "./lotus";

export function Footer() {
  return (
    <footer className="mt-20 bg-forest-900 text-ivory">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 text-gold-300"><Lotus className="h-8 w-8" /><span className="font-display text-2xl">COCON d’ALUR</span></div>
          <p className="mt-3 font-display text-lg italic text-gold-300">{SITE.signature}</p>
        </div>
        <ul className="space-y-3 text-sm">
          <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />{SITE.address}</li>
          <li className="flex gap-2"><Phone className="h-4 w-4 text-gold-300" /><a href={`tel:${SITE.phoneTel}`}>{SITE.phone}</a> · <a href={SITE.whatsapp}>WhatsApp</a></li>
          <li className="flex gap-2"><Mail className="h-4 w-4 text-gold-300" /><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
          <li>Réseaux : {SITE.social}</li>
        </ul>
        <ul className="space-y-2 text-sm">
          <li><Link href="/legal/confidentialite" className="hover:text-gold-300">Politique de confidentialité</Link></li>
          <li><Link href="/legal/cgv" className="hover:text-gold-300">Conditions générales de vente</Link></li>
          <li><Link href="/legal/reservation" className="hover:text-gold-300">Conditions de réservation et d’annulation</Link></li>
        </ul>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-ivory/60">© COCON d’ALUR</div>
    </footer>
  );
}
