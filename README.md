# COCON d’ALUR — La Maison du Bien-être

> COCON d’ALUR, la maison du bien-être.

Plateforme Next.js (App Router, TypeScript, Tailwind) + Supabase : parapharmacie, centre de bien-être, réservation, espace client. Architecture détaillée : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Démarrage

```bash
npm install
cp .env.example .env.local   # renseigner les clés Supabase
npm run dev
```

Sans Supabase configuré, le site fonctionne en **mode démonstration** (données fictives clairement étiquetées « [DÉMO] »).

## Supabase — mise en place pas à pas

Projet : `lqlfciaelhmaozxwunun` (https://lqlfciaelhmaozxwunun.supabase.co).

1. Dans le tableau de bord Supabase, ouvrir **SQL Editor** → **New query**.
2. Coller puis exécuter (**Run**), **dans cet ordre exact**, le contenu de :
   1. `supabase/migrations/0001_schema.sql` (tables, index, contrainte anti double-réservation)
   2. `supabase/migrations/0002_functions_rls.sql` (rôles, disponibilités, réservation, RLS)
   3. `supabase/migrations/0003_orders_payments_dashboard.sql` (commandes, paiements, tableau de bord)
   4. `supabase/migrations/0004_roles_read_grants.sql` (lecture des rôles)
   5. `supabase/migrations/0005_production_catalog_and_admin_workflows.sql` (masquage des données démo, édition du catalogue et suivi des statuts RDV)
   6. `supabase/seed.sql` uniquement en développement (données **[DÉMO]**, à ne pas charger en production)
3. **Settings → API** : copier l’URL, la clé `anon` et la clé `service_role` dans `.env.local` (et dans Vercel → Environment Variables). Le `.env.example` est un modèle ; le `.env.local` contient les clés privées et ne doit jamais être partagé. La clé `service_role` ne doit jamais être commitée ni exposée côté navigateur.
4. **Authentication → Providers** : activer Email. Créer votre compte via `/connexion`.
5. Donner le rôle super administrateur à votre compte (SQL Editor) :
   `insert into user_roles (user_id, role_id) select id, 'super_admin' from auth.users where email = 'VOTRE_EMAIL';`
6. Renseigner dans `site_settings` les règles métier (aucune valeur par défaut n’est inventée) : `shipping_fee_fcfa`, `free_shipping_threshold_fcfa` (optionnel), `cancellation_hours` (valeur numérique JSON, ex. `insert into site_settings (key, value) values ('cancellation_hours', '24')` — 24 n’est qu’un exemple de format, à fixer par la direction).

Les scripts ont été vérifiés sur un PostgreSQL local (PGlite) : chargement sans erreur, un seul client obtient un créneau donné, l’annulation libère le créneau, le prix de commande est recalculé en base, une commande ne passe « payée » que via `mark_payment_result` (réservé au `service_role`), le tableau de bord est refusé à un simple client. Ce n’est pas un test sur le projet Supabase réel. Avant lancement, appliquez les cinq migrations à un projet de préproduction et validez une réservation avec un compte de test.

En production, l’application refuse le démarrage sans les trois variables Supabase, sans migration 0005, ou si la base ne contient pas au moins un produit actif, une prestation active et un professionnel actif/validé, tous hors démo. Les déploiements Vercel Preview restent séparés du contrôle de démarrage production.

## Tests

`npm test` (moteur de créneaux, confirmation de paiement), `npm run lint`, `npm run typecheck`, `npm run build`.

Le workflow CI exécute déjà lint, vérification TypeScript, tests unitaires et build. Pour tester une réservation réelle sur un projet de préproduction isolé, renseigner les variables `SUPABASE_TEST_*` décrites dans le test, définir `SUPABASE_TEST_CONFIRM_STAGING=true`, puis lancer `npm run test:supabase`. Ce test crée puis annule un rendez-vous ; ne le lancez jamais contre la production.

## État d’avancement

| Élément | État |
|---|---|
| Site public (accueil, parapharmacie, produit, centre, équipe, contact, légal) | ✅ (mode démo en développement ; démo masquée en production) |
| Schéma SQL, RLS, anti double-réservation (contrainte GiST), holds | ✅ migrations versionnées — **à appliquer et rejouer sur Supabase de préproduction** |
| Auth + espace client (commandes, RDV, fidélité) | 🟡 code prêt, à tester avec un projet Supabase |
| Réservation (créneaux, hold, soumission) | 🟡 idem |
| Panier | ✅ (client) |
| Tunnel de commande + création de commande côté serveur | 🟡 code prêt (commande « en attente de paiement ») |
| Paiement en ligne (MTN MoMo / Orange Money / carte) | 🔌 **non intégré** : interface `PaymentProvider` + webhook vérifié prêts, aucun prestataire choisi ; aucun paiement simulé |
| Notifications email / WhatsApp | 🔌 **non intégré** : consentements et journal `notification_logs` (statut `not_configured`, jamais « envoyé » sans fournisseur) |
| Espace client : annulation de RDV (règle admin), consentements | 🟡 code prêt ; adresses, favoris, profil : ⬜ |
| Back-office : tableau de bord, commandes, produits, stock, prestations, horaires récurrents, statuts RDV | 🟡 code prêt après migration 0005 ; calendrier visuel, congés, photos et contenus : ⬜ |
| Espace professionnel (agenda) | 🟡 liste seule ; notes privées, indisponibilités : ⬜ |
| Textes juridiques (CGV, confidentialité, annulation) | ⬜ à rédiger par la direction |

Aucun prix, produit, prestation ou politique n’est réel : tout est à saisir par la direction.

## Déploiement (Vercel)

1. Vercel → **Add New → Project** → importer `gracejonathan2605-design/COCONDALUR`. Framework : Next.js (racine du dépôt, aucun réglage de build à changer). Branche de production : `main` après fusion, ou la branche `gracejonathan2605-design-cocon-dalur-platform` pour tester (déploiement « Preview »).
2. **Settings → Environment Variables** : `NEXT_PUBLIC_SITE_URL` (URL du site), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
3. **Deploy** (ou *Redeploy* après avoir saisi les variables).
4. Supabase → Authentication → URL Configuration : ajouter l’URL Vercel dans *Site URL* et *Redirect URLs*.

Le fichier `.npmrc` (`legacy-peer-deps=true`) évite l’erreur ERESOLVE à l’installation ; le build fonctionne même sans variables (mode démonstration).

Importer le dépôt GitHub dans Vercel, définir les variables de `.env.example` par environnement (dev / preview / production), connecter le domaine personnalisé. Les déploiements suivent les push GitHub.
