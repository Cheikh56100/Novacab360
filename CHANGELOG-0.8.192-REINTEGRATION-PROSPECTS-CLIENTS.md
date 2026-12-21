# NOVACAB 360 — 0.8.192 — Réintégration prospects et création de clients

## Parcours métier réintégré

- Réintégration de l'écran `ClientCreationPage` dans NOVACAB Process et NOVACAB Compta.
- Ajout d'une entrée de navigation dédiée dans chaque application.
- Utilisation du référentiel partagé `ldm_prospects` et des mêmes API Supabase.
- Conservation du contrôle d'appartenance au portefeuille et de l'idempotence de la conversion prospect → client.
- Rafraîchissement du référentiel après création du dossier.
- L'accès à la fiche client et à la fiche documentaire permanente reste proposé après conversion.

## Règles d'ouverture

- Suppression du circuit d'approbation à quatre yeux dans l'interface : un membre actif du portefeuille peut créer directement le dossier qu'il a préparé.
- Le code appelle la RPC de demande pour initialiser l'état historique du prospect, puis la RPC de création dans la même action utilisateur.
- L'affectation du collaborateur comptable devient facultative à l'ouverture ; elle peut être réalisée ultérieurement depuis la fiche client.
- Les contrôles d'authentification, d'activité du membre, de portefeuille, de dates et d'affectation des rôles renseignés restent en place.
- Ajout de la migration consolidée `20261221120000_novacab_reintegrate_prospect_creation.sql` dans le dépôt racine, Process et les références Compta.
- Les six prospects historiques archivés, déjà convertis et reliés à six clients existants, sont restaurés avec leurs UUID ; la ligne de suivi de lettre de mission conserve ainsi son lien.
- Les fonctions privilégiées résident dans `novacab_private`, non exposé par le Data API ; les RPC publiques sont `SECURITY INVOKER`.
- La migration est préparée mais n'a pas encore été appliquée au projet distant.

## TVA prospects

- Le budget est saisi à partir de cinq données de base (nombre de paies, prix unitaire paie, comptabilité HT mensuelle, bilan HT annuel, AG HT annuel) ; les totaux sont calculés et synchronisés par le dépôt partagé.
- Ajout dans le formulaire des champs régime déclaratif, périodicité, jour d'échéance et taux de TVA facturé.
- Lecture et sauvegarde des champs `vat_periodicity`, `vat_due_day` et `vat_billing_rate`.
- Conservation de la distinction entre régime déclaratif et taux de TVA facturé.

## Tests

- Process : 677 tests, 676 réussis, 1 ignoré, 0 échec.
- Compta : 533 tests réussis, 0 échec.
- Suite complète : 1 542 tests, 1 541 réussis, 1 ignoré, 0 échec. Détail dans `docs/AUDIT-PREDEPLOIEMENT-0.8.192.md`.

## Limites

- Le build unifié a été tenté mais échoue sur `vite: Permission denied` ; `npm ci` a dépassé le délai disponible et `npm ci --offline` ne disposait pas du cache nécessaire. Le build doit être rejoué sur un runner propre (GitHub Actions).
- Aucune migration Supabase n'a été exécutée.
- Aucun push GitHub ni déploiement n'a été effectué.
