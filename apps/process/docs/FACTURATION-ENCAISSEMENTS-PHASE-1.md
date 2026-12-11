# Facturation et encaissements — version 0.6.32

## Facturation
- Le module devis/factures existant est activé dans la navigation.
- La numérotation est attribuée côté base à l'émission, de façon transactionnelle.
- Les documents émis restent immuables ; une migration complémentaire encadre les transitions de statut et interdit leur remise en brouillon.
- Les avoirs et documents correctifs restent une évolution dédiée : ne pas modifier une facture émise pour corriger ses montants.

## Encaissements
- Le module est activé dans la navigation.
- Import CSV, détection du séparateur, colonnes montant/crédit/débit, déduplication et aperçu.
- Saisie manuelle d'un règlement, affectation facultative à une facture et mise à jour atomique du solde.
- Proposition de rapprochement par montant restant dû exact ; confirmation manuelle explicite.
- Les mouvements débiteurs ne sont jamais proposés comme encaissements.
- Les préférences client (mode et jour habituel) sont persistées par portefeuille.

## Migrations
Appliquer dans l'ordre toutes les migrations antérieures, puis :
- `20261203_pilotage_encaissements_workflows.sql`
- `20261204_pilotage_billing_status_guard.sql`

Les fonctions RPC contrôlent l'utilisateur authentifié et le portefeuille, et enregistrent l'affectation du règlement dans une transaction SQL.

## Limites de cette phase
- Import XLSX non activé ; seul le CSV est annoncé et accepté.
- Pas de connexion bancaire directe ni de prélèvement SEPA initié par l'application.
- Les avoirs, l'envoi automatique des factures par e-mail et l'intégration comptable restent à traiter.
- La mise en production nécessite l'application des migrations et un test de bout en bout sur un portefeuille de recette.

## Complément 0.6.32 — fiabilisation de l'import et recette
- Validation calendaire des dates CSV (les dates impossibles sont rejetées avant envoi à PostgreSQL).
- Prise en charge des espaces insécables dans les montants et des montants négatifs entre parenthèses.
- Import des mouvements en un seul lot SQL avec déduplication par contrainte unique, au lieu d'une succession d'insertions unitaires.
- Protocole de recette détaillé : `RECETTE-FACTURATION-ENCAISSEMENTS.md`.
