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

## Supabase

Appliquer dans l’ordre les migrations de `supabase/migrations/` (SQL Editor ou `supabase db push`) :
`0001_schema.sql` (tables), `0002_functions_rls.sql` (rôles, fonctions de disponibilité/réservation, RLS).
Ne jamais exposer `SUPABASE_SERVICE_ROLE_KEY` côté client.
Premier super administrateur : après inscription, insérer `(user_id, 'super_admin')` dans `user_roles` via le SQL Editor.

## Tests

`npm test` (moteur de créneaux), `npm run lint`, `npm run typecheck`, `npm run build`.

## État d’avancement

| Élément | État |
|---|---|
| Site public (accueil, parapharmacie, produit, centre, équipe, contact, légal) | ✅ (données démo sans Supabase) |
| Schéma SQL, RLS, anti double-réservation (contrainte GiST), holds | ✅ écrit — **non encore exécuté sur un projet Supabase réel** |
| Auth + espace client (commandes, RDV, fidélité) | 🟡 code prêt, à tester avec un projet Supabase |
| Réservation (créneaux, hold, soumission) | 🟡 idem |
| Panier | ✅ (client) |
| Tunnel de commande + création de commande côté serveur | ⬜ |
| Paiement en ligne (MTN MoMo / Orange Money / carte) | 🔌 **non intégré** : interface `PaymentProvider` seule, aucun prestataire ; aucun paiement simulé |
| Notifications email / WhatsApp | 🔌 **non intégré** |
| Back-office, espace professionnel, dashboard | ⬜ |
| Textes juridiques (CGV, confidentialité, annulation) | ⬜ à rédiger par la direction |

Aucun prix, produit, prestation ou politique n’est réel : tout est à saisir par la direction.

## Déploiement (Vercel)

Importer le dépôt GitHub dans Vercel, définir les variables de `.env.example` par environnement (dev / preview / production), connecter le domaine personnalisé. Les déploiements suivent les push GitHub.
