# Novacab Process 0.6.74 — Reprise AGE / AGO et EBICS

## AGE / AGO
- Ajout d’un espace dédié AGE / AGO dans la navigation Novacab Process.
- Lecture depuis le référentiel Novacab des historiques `ageAgoHistory`, des informations AGE et des exercices annuels nécessaires.
- Import explicite et idempotent des historiques par dossier et par exercice vers `pilotage_ago_records`.
- Modification et enregistrement des informations de tenue, dépôt au greffe, déposant, capitaux propres, AGE et commentaires directement dans Process.
- Les données sources de Novacab ne sont pas modifiées.

## EBICS
- Le bouton de reprise EBICS lit désormais les banques réellement enregistrées dans `administration.tools.ebicsBanks` des dossiers Novacab accessibles.
- Import par banque dans le moteur de procédures existant, avec reprise des comptes bancaires, des opérations EBICS, des dates d’ajout/suppression et des statuts.
- Les banques déjà présentes sont enrichies au lieu d’être dupliquées. Les comptes et opérations sources sont conservés dans `ebics_source_data`.
- Les données d’authentification, mots de passe et certificats ne sont pas copiés.

## Migrations à appliquer dans Supabase
- `20261117_pilotage_ago_records.sql`
- `20261226_pilotage_ebics_legacy_data.sql`

La migration AGE / AGO dépend de la fonction `pilotage_can_access_client_id` créée par la migration d’accès dossiers 0.6.73. La migration EBICS dépend de `pilotage_procedures` créée par le moteur de procédures et des colonnes EBICS ajoutées dans `20261216_pilotage_ebics_per_bank.sql`. Appliquer les migrations manquantes dans l’ordre chronologique avant d’utiliser les écrans.

## Vérifications
- Tests automatisés : 280/280 réussis.
- Compilation Vite non vérifiée : les dépendances n’ont pas pu être installées dans l’environnement de préparation.
- Les imports réels ne sont pas exécutés dans cette archive : ils sont lancés par un utilisateur autorisé depuis les boutons de reprise après application des migrations.
