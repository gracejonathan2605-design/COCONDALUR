# COCON d’ALUR — Architecture (Phase 1)

> Signature officielle : **« COCON d’ALUR, la maison du bien-être. »**
> Langue : français · Devise : FCFA (XAF, sans décimales) · Fuseau : Africa/Douala · Pays : Cameroun

Légende : ✅ implémenté et testable · 🟡 partiel · ⬜ prévu · 🔌 nécessite un prestataire réel (non intégré tant que les identifiants ne sont pas fournis).

## 1. Architecture technique

```mermaid
flowchart LR
  U[Navigateur / mobile] --> V[Vercel : Next.js App Router]
  V -->|Server Components / Server Actions| S[(Supabase : Postgres + RLS)]
  V --> A[Supabase Auth]
  V --> ST[Supabase Storage : images]
  PAY[Prestataire paiement 🔌] -->|webhook signé| V
  V -->|vérification serveur| PAY
  V --> NOTIF[Email / WhatsApp 🔌]
```

- **Frontend** : Next.js (App Router), TypeScript strict, Tailwind CSS, composants réutilisables, mobile-first, `lucide-react`.
- **Backend** : Supabase (Postgres, Auth, Storage, RLS). La logique critique est dans des **fonctions SQL** transactionnelles (disponibilités, réservation, expiration de hold), pas dans le client.
- **Sécurité** : clé `service_role` uniquement côté serveur (`server-only`). Les prix sont recalculés côté serveur depuis la base ; le client n’envoie jamais de prix.
- **Paiement** : abstraction `PaymentProvider` (`src/lib/payments`). Statuts `pending/succeeded/failed/cancelled`. Une commande passe à « payée » **uniquement** après vérification serveur auprès du prestataire (webhook signé + appel de vérification). Aucun mode « succès simulé ». Prestataires à évaluer : Campay, Monetbil, Flutterwave (conditions et disponibilité à confirmer par la direction) 🔌.
- **Notifications** : table `notification_logs` ; le statut `sent/delivered/failed` provient du prestataire, jamais de l’enregistrement d’une réservation. Email (alternative) et WhatsApp Business Platform via fournisseur compatible 🔌.
- **Environnements** : dev, préproduction (preview Vercel + projet Supabase staging), production. Déploiement automatique GitHub → Vercel.
- **Observabilité** : logger serveur structuré, `error.tsx`/`not-found.tsx`, `audit_logs` pour actions sensibles.

## 2. Arborescence

```
.
├─ docs/ARCHITECTURE.md
├─ supabase/
│  ├─ migrations/        # SQL versionné
│  └─ seed.sql           # DONNÉES DE DÉMO (marquées « [DÉMO] »)
├─ src/
│  ├─ app/               # (public) boutique/ reserver/ compte/ pro/ admin/ api/ sitemap robots error not-found
│  ├─ components/        # ui/ layout/ shop/ booking/
│  └─ lib/               # supabase/ payments/ notifications/ availability/ format logger
├─ tests/                # Vitest + tests SQL
├─ .env.example · vercel.json · README.md
└─ .github/workflows/ci.yml
```

## 3. Schéma de base de données

Toutes les tables ont la RLS activée, des UUID et `created_at/updated_at`.

| Domaine | Tables |
|---|---|
| Identité & rôles | `profiles`, `roles`, `user_roles`, `customer_consents`, `customer_addresses`, `shipping_addresses` |
| Boutique | `product_categories` (arborescente), `products`, `product_images`, `inventory`, `product_recommendations`, `promotions`, `coupons` |
| Commandes & paiement | `orders`, `order_items`, `payments`, `payment_events` (idempotence webhook) |
| Centre | `service_categories`, `services`, `consultation_types`, `professionals`, `professional_profiles`, `professional_services`, `professional_availabilities`, `professional_breaks`, `professional_time_off` |
| Réservation | `appointments` (contrainte d’exclusion GiST anti-chevauchement par professionnel), `appointment_status_history`, `appointment_notifications` |
| Données sensibles | `professional_private_notes` (auteur uniquement) |
| Fidélité | `gift_cards`, `gift_card_transactions`, `discovery_vouchers`, `loyalty_accounts`, `loyalty_transactions` |
| Communication | `notifications`, `notification_templates`, `notification_logs`, `reviews` (publiés après validation) |
| Contenu & audit | `site_settings`, `audit_logs` |

Points clés :
- **Anti double-réservation** : `EXCLUDE USING gist (professional_id WITH =, during WITH &&) WHERE (status IN ('hold','pending','confirmed'))`. Un *hold* temporaire (`hold_expires_at`) est libéré par `release_expired_holds()`.
- **Fonctions SQL** : `get_available_slots`, `create_appointment_hold`, `confirm_appointment`, `cancel_appointment` (libère le créneau + historique), `has_role`, `has_permission`.
- **Prix** : `order_items.unit_price_fcfa` figé côté serveur depuis `products` ; aucun droit d’écriture client sur prix, totaux, statut de paiement.
- **RLS** : client = ses lignes ; staff = selon rôle ; professionnel = son planning ; notes privées = auteur seul ; catalogue public = lignes actives et professionnels validés.

Rôles : `super_admin`, `direction`, `pharmacy_manager`, `wellness_manager`, `esthetician`, `physiotherapist`, `nutritionist`, `stock_manager`, `customer`.

## 4. Parcours utilisateur

**Achat** : accueil → parapharmacie (filtres/recherche) → fiche produit → panier → adresse & livraison → code promo → paiement 🔌 → attente de confirmation serveur → commande « payée » → email/WhatsApp 🔌.

**Réservation** : prestation/consultation → description & prix → professionnel habilité → date → créneaux réellement libres → hold temporaire → coordonnées → (paiement 🔌 si activé) → confirmation → rappel 🔌.

**Professionnel** : connexion → agenda → fiche client minimale → réalisé/absent → indisponibilités → notes privées (nutritionniste/kiné).

**Client** : inscription → profil, adresses, commandes, rendez-vous, favoris, fidélité, consentements.

## 5. Fonctionnalités du back-office

Dashboard (CA, commandes, panier moyen, top/flop produits, RDV du jour, taux d’annulation/présence, stock bas, paiements en attente, nouveaux clients ; filtres ; **aucune donnée fictive en production**) · Produits/catégories/stock/promos · Commandes, statuts, export · Calendrier RDV jour/semaine/mois, attribution manuelle · Professionnels, disponibilités, congés · Prestations & consultations configurables · Fidélité, cartes cadeaux, bons de découverte, codes promo · Contenu (bannières, textes, coordonnées, avis à valider) · Notifications (modèles, journal, renvoi) · Rôles & permissions · Journal d’audit.

Matrice (résumé) : super_admin = tout ; direction = lecture globale + fidélité + contenu ; pharmacy_manager = boutique/commandes ; wellness_manager = centre/RDV/pros ; stock_manager = stock ; esthetician/physiotherapist/nutritionist = leur agenda (+ notes privées pour nutritionniste/kiné).

## Phasage & statut

| # | Phase | Statut |
|---|---|---|
| 1 | Architecture, init, design system | ✅ |
| 2 | Supabase, auth, rôles | 🟡 (migrations à appliquer et valider en préproduction) |
| 3 | Site public | ✅ (contenu réel à saisir avant publication) |
| 4 | Catalogue & e-commerce | 🟡 (gestion catalogue/stock prête après migration 0005) |
| 5 | Paiement 🔌 | ⬜ (identifiants prestataire requis) |
| 6 | Réservation & calendrier | 🟡 (réservation et horaires récurrents ; validation Supabase requise) |
| 7 | Espace client | 🟡 (commandes, rendez-vous et consentements ; validation Supabase requise) |
| 8 | Back-office | 🟡 (commandes, catalogue, stock, prestations, horaires et statuts RDV) |
| 9 | Sécurité/SEO/tests | 🟡 (tests automatisés CI ; parcours Supabase à valider en préproduction) |
| 10 | Déploiement & docs | 🟡 (variables, migrations et données commerciales à configurer) |

Prix, produits, prestations, horaires et professionnels du `seed.sql` sont **des données de démo** (préfixe « [DÉMO] ») et ne représentent aucune politique commerciale réelle.
