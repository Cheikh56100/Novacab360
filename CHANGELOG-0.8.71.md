# NOVACAB 360 — 0.8.71

## NOVACAB Facturation et harmonisation Snow

- Création d’une application indépendante `/facturation/` à partir des écrans métier existants de devis/factures et encaissements de NOVACAB Process.
- Réutilisation des mêmes sessions Supabase, du référentiel clients Novacab soumis à RLS et du contrôle d’accès logiciel.
- Navigation dédiée : Devis & factures / Encaissements. Les fonctionnalités existantes de création de devis/factures, identité, paramètres, saisie de règlements, import CSV bancaire et rapprochement manuel sont réutilisées.
- L’entrée catalogue historique `encaissement` est renommée `NOVACAB Facturation` et pointe vers `/facturation/`. Aucune licence cabinet ou collaborateur n’est attribuée automatiquement.
- L’application est ajoutée au build unifié et au menu du portail.
- Le socle Snow commun est chargé dans Process, Compta, Suivi AGO, Suivi Avis et Temps ; neutralisation renforcée des anciens aplats bleu nuit de la page de connexion.
- Migration NOVACAB Temps : vérification Supabase confirmant que les migrations `novacab_temps_time_tracking`, `novacab_temps_business_links` et `novacab_temps_reference_integrity` sont déjà enregistrées.

## Vérifications et limites

- Tests automatisés Node exécutés pour le cœur, portail, UI, Temps, Suivi AGO, Suivi Avis et Auto-Saisie.
- Build Vite non confirmé dans cet environnement : les dépendances ne sont pas présentes et `npm install` a dépassé le délai imparti.
- Les traitements Facturation sont réutilisés depuis NOVACAB Process ; les parcours complets devront être validés en navigateur avec un compte habilité avant mise en production.
