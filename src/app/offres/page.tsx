import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Gift, Sparkles } from "lucide-react";
import { ButtonLink, PageShell } from "@/components/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Offres, fidélité & cartes cadeaux",
  description: "Découvrez le bon découverte, la carte de fidélité et les cartes cadeaux COCON d’ALUR à Yaoundé.",
};

export default function OffersPage() {
  return (
    <PageShell title="Offres & cartes cadeaux" subtitle="Des attentions à s’offrir ou à partager, dans l’esprit bien-être de COCON d’ALUR.">
      <section className="offers-brand">
        <div className="offers-brand__copy">
          <span className="offer-eyebrow">Naturellement pour vous</span>
          <h2>Un peu plus de douceur à chaque visite.</h2>
          <p>Retrouvez les offres et cartes présentées par notre équipe. Les conditions sont détaillées ici pour que vous puissiez en profiter en toute simplicité.</p>
          <a className="offer-text-link" href="#cartes">Découvrir les cartes <ArrowRight aria-hidden="true" /></a>
        </div>
        <Image src="/brand/cocon-naturellement.webp" width={1080} height={720} alt="Visuel de marque COCON d’ALUR : « Naturellement pour vous »." className="offers-brand__image" />
      </section>

      <section className="offers-univers">
        <div className="offers-univers__copy">
          <span className="offer-eyebrow">Deux univers, un même accueil</span>
          <h2>Beauté, santé et bien-être à Ahala.</h2>
          <p>La parapharmacie réunit soins du visage et du corps, dermocosmétique, soins capillaires, hygiène et bien-être. Le centre propose des moments de détente et des prestations de soin.</p>
          <div className="offers-univers__links">
            <ButtonLink href="/parapharmacie" variant="outline">Explorer la parapharmacie</ButtonLink>
            <ButtonLink href="/centre" variant="gold">Découvrir le centre</ButtonLink>
          </div>
        </div>
        <figure className="offers-univers__poster">
          <Image src="/offres/univers-cocon.webp" width={1536} height={1024} alt="Affiche des deux univers COCON d’ALUR : produits de parapharmacie, soins du visage et du corps, massages, hammam et sauna." />
          <figcaption>Parapharmacie et centre de bien-être COCON d’ALUR.</figcaption>
        </figure>
      </section>

      <section id="cartes" className="offers-cards-section">
        <div className="offers-heading">
          <span className="offer-eyebrow">Le plaisir de prendre soin</span>
          <h2>Les attentions COCON</h2>
          <p>Consultez les conditions de chaque offre, puis contactez-nous ou passez nous voir pour en bénéficier.</p>
        </div>
        <div className="offers-cards">
          <article className="offer-card">
            <div className="offer-card__visual"><Image src="/offres/bon-decouverte.webp" width={1536} height={1024} alt="Bon découverte COCON d’ALUR d’une valeur de 5 000 FCFA." /></div>
            <div className="offer-card__body">
              <span className="offer-card__icon"><Sparkles aria-hidden="true" /></span>
              <span className="offer-card__eyebrow">Votre prochaine visite</span>
              <h3>Bon découverte · 5 000 FCFA</h3>
              <ul>
                <li>Offert pour un achat ou un soin d’au moins 30 000 FCFA.</li>
                <li>À utiliser lors d’une prochaine visite, sur un achat en parapharmacie ou un soin.</li>
                <li>Valable 60 jours à compter de sa date d’obtention.</li>
                <li>La transaction d’utilisation doit atteindre 30 000 FCFA ; le bon ne s’applique pas à l’achat qui l’a généré.</li>
              </ul>
              <Link className="offer-text-link" href="/contact">Demander les modalités <ArrowUpRight aria-hidden="true" /></Link>
            </div>
          </article>

          <article className="offer-card">
            <div className="offer-card__visual"><Image src="/offres/carte-fidelite.webp" width={1536} height={1024} alt="Carte de fidélité COCON d’ALUR : dix soins donnent droit à 20 % de réduction sur le prochain soin." /></div>
            <div className="offer-card__body">
              <span className="offer-card__icon"><Sparkles aria-hidden="true" /></span>
              <span className="offer-card__eyebrow">Un rituel récompensé</span>
              <h3>Carte de fidélité</h3>
              <p>Après 10 soins, profitez de 20 % de réduction sur votre prochain soin, selon les conditions de la carte remise par l’équipe.</p>
              <Link className="offer-text-link" href="/reserver">Choisir un soin <ArrowRight aria-hidden="true" /></Link>
            </div>
          </article>

          <article className="offer-card">
            <div className="offer-card__visual"><Image src="/offres/carte-cadeau.webp" width={1536} height={1024} alt="Carte cadeau COCON d’ALUR à offrir pour un moment de bien-être ou des achats en parapharmacie." /></div>
            <div className="offer-card__body">
              <span className="offer-card__icon"><Gift aria-hidden="true" /></span>
              <span className="offer-card__eyebrow">Une jolie attention</span>
              <h3>Carte cadeau</h3>
              <p>À offrir pour une prestation du centre ou un achat en parapharmacie. La carte est à présenter à l’accueil lors de son utilisation.</p>
              <p className="offer-card__fineprint">Écrivez-nous pour choisir le montant et connaître les modalités de retrait.</p>
              <a className="offer-text-link" href={SITE.whatsapp} target="_blank" rel="noreferrer">Demander une carte cadeau <ArrowUpRight aria-hidden="true" /></a>
            </div>
          </article>
        </div>
      </section>

      <section className="offers-visit">
        <div>
          <span className="offer-eyebrow">À bientôt chez COCON d’ALUR</span>
          <h2>Votre prochaine attention commence ici.</h2>
          <p>{SITE.address} · {SITE.phone}</p>
        </div>
        <a className="button-link button-link--gold" href={SITE.mapUrl} target="_blank" rel="noreferrer">Nous trouver <ArrowUpRight aria-hidden="true" /></a>
      </section>
    </PageShell>
  );
}
