import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Heart, Leaf, MapPin, Sparkles } from "lucide-react";
import { ButtonLink, DemoBanner, Section } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { Lotus } from "@/components/lotus";
import { getCategories, getProducts, getServices } from "@/lib/catalog";
import { formatDuration, formatFcfa } from "@/lib/format";
import { SITE } from "@/lib/site";

const promises = [
  { icon: Leaf, title: "Beauté & bien-être", detail: "Deux univers, un même cocon" },
  { icon: Heart, title: "À votre rythme", detail: "Un moment pour vous" },
  { icon: MapPin, title: "À Yaoundé", detail: "Ahala · Barrière" },
];

export default async function HomePage() {
  const [cats, prods, servs] = await Promise.all([getCategories(), getProducts(), getServices()]);
  const featured = prods.data.filter((p) => p.isFeatured || p.isNew).slice(0, 4);
  const isDemo = prods.isDemo || servs.isDemo;

  return (
    <>
      <section className="home-hero">
        <Image
          src="/cocon-hero.webp"
          alt="Une cliente profite d’un soin du visage dans un espace apaisant et végétal."
          fill
          priority
          sizes="100vw"
          className="home-hero__image"
        />
        <div className="home-hero__shade" aria-hidden="true" />
        <div className="home-hero__glow" aria-hidden="true" />
        <div className="home-hero__content">
          <div className="home-hero__brand"><Image src="/brand/cocon-logo.webp" alt="COCON d’ALUR, la maison du bien-être, parapharmacie et centre de bien-être à Yaoundé." width={1080} height={720} /></div>
          <p className="home-hero__eyebrow"><span /> Bienvenue chez COCON d’ALUR</p>
          <h1 className="home-hero__title">Une parenthèse<br />rien qu’<em>à vous.</em></h1>
          <p className="home-hero__intro">La parapharmacie et le bien-être se rencontrent à Yaoundé. Entrez, respirez, prenez soin de vous.</p>
          <div className="home-hero__actions">
            <Link href="/parapharmacie" className="home-cta home-cta--gold">Explorer la parapharmacie <ArrowUpRight aria-hidden="true" /></Link>
            <Link href="/reserver" className="home-cta home-cta--light">Réserver un soin <ArrowRight aria-hidden="true" /></Link>
          </div>
          <div className="home-hero__signature"><MapPin aria-hidden="true" /> {SITE.address} <span /> {SITE.signature}</div>
        </div>
        <div className="home-hero__seal" aria-hidden="true">
          <span className="home-hero__seal-ring">SOUFFLE · BEAUTÉ · ÉQUILIBRE ·</span>
          <Lotus className="h-9 w-9" />
          <span className="home-hero__seal-caption">Votre maison<br />du bien-être</span>
        </div>
        <a href="#univers" className="home-hero__scroll" aria-label="Découvrir les univers COCON d’ALUR"><span>Découvrir</span><ArrowDownRight aria-hidden="true" /></a>
      </section>

      <div className="home-demo-wrap"><DemoBanner show={isDemo} /></div>

      <section className="home-promise" aria-label="L’expérience COCON d’ALUR">
        <div className="home-promise__inner">
          {promises.map(({ icon: Icon, title, detail }) => (
            <div className="home-promise__item" key={title}>
              <span className="home-promise__icon"><Icon aria-hidden="true" /></span>
              <span><strong>{title}</strong><small>{detail}</small></span>
            </div>
          ))}
        </div>
      </section>

      <section id="univers" className="home-universes">
        <div className="home-section-heading">
          <p className="section-kicker">Votre moment commence ici</p>
          <h2>Deux chemins vers <em>le mieux-être.</em></h2>
          <p>Un conseil beauté, un soin, ou simplement le plaisir de ralentir : choisissez votre porte d’entrée.</p>
        </div>

        <div className="home-universes__grid">
          <Link href="/parapharmacie" className="universe-card universe-card--shop">
            <Image src="/cocon-dermocosmetique.webp" alt="Flacons de soins, fleur d’hibiscus et feuillage tropical." fill sizes="(max-width: 768px) 100vw, 50vw" className="universe-card__image" />
            <span className="universe-card__wash" aria-hidden="true" />
            <span className="universe-card__content">
              <span className="universe-card__kicker">Les gestes qui font du bien</span>
              <strong>La parapharmacie</strong>
              <span className="universe-card__link">Trouver votre essentiel <ArrowUpRight aria-hidden="true" /></span>
            </span>
            <span className="universe-card__number">01</span>
          </Link>
          <Link href="/centre" className="universe-card universe-card--spa">
            <Image src="/cocon-spa.webp" alt="Une cabine de soin lumineuse, préparée avec des serviettes et des plantes tropicales." fill sizes="(max-width: 768px) 100vw, 50vw" className="universe-card__image" />
            <span className="universe-card__wash" aria-hidden="true" />
            <span className="universe-card__content">
              <span className="universe-card__kicker">Un instant pour souffler</span>
              <strong>Le centre de bien-être</strong>
              <span className="universe-card__link">Découvrir les soins <ArrowUpRight aria-hidden="true" /></span>
            </span>
            <span className="universe-card__number">02</span>
          </Link>
        </div>
      </section>

      {cats.data.length > 0 && (
        <Section title="Explorez nos univers" subtitle="Des essentiels choisis pour accompagner vos rituels du quotidien." className="home-categories">
          <div className="category-chips">
            {cats.data.map((category) => (
              <Link key={category.id} href={`/parapharmacie?categorie=${category.slug}`} className="category-chip">
                <Sparkles aria-hidden="true" /><span>{category.name}</span><ArrowUpRight aria-hidden="true" />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {featured.length > 0 && (
        <Section title="Les petites attentions" subtitle="Une sélection de nouveautés et de favoris à découvrir." className="home-products">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{featured.map((product) => <ProductCard key={product.id} product={product} />)}</div>
          <div className="section-more"><ButtonLink href="/parapharmacie" variant="outline">Voir toute la parapharmacie</ButtonLink></div>
        </Section>
      )}

      <section className="home-ritual">
        <div className="home-ritual__ornament" aria-hidden="true"><Lotus /></div>
        <div className="home-ritual__copy">
          <p className="section-kicker">Le soin de soi, sans se presser</p>
          <h2>Et si vous vous<br /><em>choisissiez</em> aujourd’hui&nbsp;?</h2>
          <p>Un massage, un soin du visage ou une consultation : découvrez les prestations et trouvez le moment qui vous ressemble.</p>
          <Link href="/reserver" className="home-ritual__link">Choisir mon soin <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="home-ritual__services">
          {servs.data.slice(0, 3).map((service, index) => (
            <Link key={service.id} href={`/reserver?prestation=${service.id}`} className="ritual-service">
              <span className="ritual-service__index">0{index + 1}</span>
              <span className="ritual-service__main"><strong>{service.name}</strong><small>{formatDuration(service.durationMinutes)} · {formatFcfa(service.priceFcfa)}</small></span>
              <ArrowUpRight aria-hidden="true" />
            </Link>
          ))}
          {servs.data.length === 0 && (
            <div className="home-ritual__empty">
              <span className="home-ritual__empty-icon"><Sparkles aria-hidden="true" /></span>
              <div>
                <strong>Votre moment vous attend.</strong>
                <p>Écrivez-nous pour découvrir les soins et disponibilités du moment.</p>
                <Link href="/contact">Échanger avec l’équipe <ArrowRight aria-hidden="true" /></Link>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="home-last-call">
        <div className="home-last-call__flower" aria-hidden="true"><Lotus /></div>
        <p className="section-kicker">Le temps de prendre soin de vous</p>
        <h2>Votre prochain beau moment<br /><em>commence ici.</em></h2>
        <p>On vous accueille à {SITE.address}.</p>
        <div className="home-last-call__actions">
          <ButtonLink href="/offres" variant="outline">Offres & cartes cadeaux</ButtonLink>
          <ButtonLink href="/contact" variant="gold">Nous rendre visite</ButtonLink>
          <ButtonLink href="/reserver" variant="outline">Réserver un soin</ButtonLink>
        </div>
      </section>
    </>
  );
}
