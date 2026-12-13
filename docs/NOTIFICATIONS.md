# Confirmations et rappels

Les notifications transactionnelles passent par Resend (e-mail) et WhatsApp Cloud API (Meta). L'application vérifie le consentement e-mail/WhatsApp du client avant chaque envoi. Les notifications en attente, les erreurs et les identifiants fournisseur sont conservés dans `notification_logs`.

## Variables serveur

Configurer ces valeurs dans l'environnement de déploiement, jamais dans une variable `NEXT_PUBLIC_*` :

```env
EMAIL_PROVIDER_API_KEY=
EMAIL_FROM=COCON d’ALUR <notifications@votre-domaine.cm>
WHATSAPP_PROVIDER_API_KEY=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_TEMPLATE_NAME=cocon_transactional_update
WHATSAPP_TEMPLATE_LANGUAGE=fr
WHATSAPP_GRAPH_API_VERSION=v27.0
CRON_SECRET=
ENABLE_APPOINTMENT_REMINDERS=false
```

Vérifier le domaine expéditeur dans Resend avant le premier e-mail. Pour WhatsApp, le token doit pouvoir envoyer des messages depuis le numéro indiqué par `WHATSAPP_PHONE_NUMBER_ID`.

## Modèle WhatsApp

Créer puis faire approuver dans Meta Business Manager un modèle de catégorie **Utility**, langue `fr`, nommé `cocon_transactional_update`. Corps proposé, avec les quatre paramètres positionnels utilisés par l'application :

```text
Bonjour {{1}}, {{2}}. {{3}} Retrouvez votre espace client : {{4}}
```

Le modèle doit être approuvé avant l'envoi des messages initiés par l'entreprise. Les rappels partent aussi avec ce modèle.

## Base et tâche planifiée

Appliquer les migrations `0006_customer_experience.sql` puis `0007_transactional_notifications.sql` après `0005`. `vercel.json` déclenche deux tâches quotidiennes (forfait Vercel Hobby : une exécution par jour maximum) : rappels à 07:00 UTC et nouvelle tentative des envois en échec à 07:30 UTC. Les notifications sont envoyées immédiatement à l'événement ; la tâche quotidienne n'est qu'un filet de rattrapage. Les rappels « bientôt » nécessitent une fréquence plus élevée (forfait Pro ou planificateur externe appelant les routes avec `CRON_SECRET`). Définir le même `CRON_SECRET` dans l'environnement Vercel pour protéger ces routes.

La première phase envoie les confirmations et relance les échecs. Après vérification des messages de confirmation, activer `ENABLE_APPOINTMENT_REMINDERS=true` pour commencer les rappels horaires (la veille et environ deux heures avant le rendez-vous).

Le statut `sent` signifie que l'API du fournisseur a accepté la requête ; il ne confirme pas la livraison finale au téléphone ou dans la boîte de réception. Les erreurs de transport sont réessayées par l'outbox jusqu'à cinq fois. Les canaux sans consentement passent à `skipped`.
