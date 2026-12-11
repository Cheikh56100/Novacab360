# NOVACAB 360 — Phase 9 : budgets et facturation dans NOVACAB CORE

## Objectif

Faire utiliser à Process et Compta le même moteur de règles budgétaires, sans supprimer les contrats applicatifs historiques ni fusionner les écrans métier.

## Mutualisations livrées en 0.8.11

- Nouveau package `@novacab/budgets`.
- Catalogue commun des cinq prestations : `comptabilite`, `box`, `paie`, `bilan`, `ag_ago`.
- Calculs HT/TTC, validation des taux de TVA et calcul de paie communs.
- Agrégation commune des prestations versionnées, sans additionner les anciens budgets et les nouvelles prestations pour un même client/exercice.
- Mode annuel ou « à confirmer » exclu des totaux mensuels ; mode mensuel seul autorise les totaux mensuels.
- Sous-total historique « comptabilité avec AGO inclus » : comptabilité + BOX + bilan + AG/AGO, avec conservation du détail indépendant des prestations.
- Dépôt Supabase commun, injecté par chaque application : lecture des versions, RPC de modification avec date d'effet obligatoire et calcul annuel serveur.
- Les fichiers Process/Compta restent des façades de compatibilité pour limiter les changements dans les écrans existants.

## Règles de calcul conservées

- Paie mensuelle : nombre de bulletins × prix unitaire HT.
- Prestations mensuelles : quantité × prix unitaire HT × 12 pour le calcul annuel, proratisé selon les jours d'effet dans l'exercice.
- Prestations annuelles (bilan, AG/AGO) : quantité × prix unitaire HT, proratisé selon les jours d'effet.
- Le prorata est calculé par le RPC Supabase sur le nombre réel de jours de l'exercice.
- Les changements ferment la version précédente à la veille de la date d'effet et écrivent un événement dans la même transaction.
- Les budgets historiques restent inchangés en l'absence de prestations versionnées.

## Vérifications du projet Supabase partagé

Contrôle en lecture seule effectué le 11/12/2026 sur `ybewryneaksqhtlagvxk` :

- Tables `process_client_budget_services` et `process_client_budget_service_events` présentes.
- RLS activée sur les deux tables.
- `authenticated` possède SELECT mais pas INSERT/UPDATE/DELETE ; `anon` ne possède pas SELECT.
- Les deux RPC `process_set_client_budget_service` et `process_client_budget_service_annual` existent, ont `SECURITY DEFINER`, un `search_path` fixé, sont exécutables par `authenticated` et non par `anon` ou `PUBLIC`.
- La RPC d'écriture vérifie le membre authentifié, le rôle admin du portefeuille, la date d'effet, le code de prestation, la quantité et le prix.
- La RPC annuelle vérifie l'année et l'accès administrateur au portefeuille, puis calcule le prorata par jours.

## Réconciliation SQL — état 0.8.12

Le modèle est présent dans la base distante, mais le SQL source reste réparti entre `apps/process/supabase/migrations/20261129170400_novacab_lot05_budgets_myunisoft.sql` et sa copie de référence dans Compta. L'historique distant contient également `novacab360_budget_service_active_unique_20261210`, dont le fichier source n'est pas encore présent dans cette archive. Les définitions distantes des RPC ont évolué par rapport au fichier Lot 5 (contrôles NULL supplémentaires et `search_path` incluant `pg_temp`).

**Aucune migration budget n'a été appliquée pendant cette tranche.** Ne pas réappliquer le Lot 5 ni recréer les tables. La prochaine étape SQL est de reconstituer et versionner le schéma réellement en place, puis de le comparer au code source avant tout déploiement.

## Tests 0.8.12

- CORE : 60 réussis.
- Process : 766 réussis, 1 ignoré.
- Compta : 320 réussis.
- Total : 1 146 réussis, 1 ignoré, 0 échec.
- Builds Vite non exécutés dans cet environnement.


### Résultat de la réconciliation 0.8.12

- Le schéma live a été inspecté colonne par colonne. Les contraintes couvrent les codes des cinq prestations, les fréquences mensuelles/annuelles, la quantité positive, le prix HT positif ou nul et la cohérence des dates.
- L'index distant porte le nom `process_client_budget_services_one_active_per_service` (et non `...one_open_version` comme dans le Lot 5 historique). Le fichier source de la migration version `20261210215852` est reconstitué avec ce nom et cet effet exact.
- Les deux RPC live ont été relues intégralement. Les contrôles NULL supplémentaires et le `search_path` `pg_catalog, public, auth, pg_temp` sont documentés dans le snapshot de référence.
- La qualité des données est propre au contrôle : 1 prestation et 1 événement activé ; aucun dossier orphelin, doublon actif, couple fréquence/prestation invalide, intervalle inversé ou chevauchement de périodes.
- Les politiques RLS existantes comprennent le garde de périmètre client et la lecture administrateur du portefeuille. Les privilèges de table et les ACL RPC ont été vérifiés.
- Le SQL Lot 5 reste une référence historique, non exécutable automatiquement. La migration reconstituée ne doit pas être rejouée sur la base déjà migrée ; son numéro est déjà présent dans l'historique distant.
- Aucune migration n'a été appliquée et aucune donnée n'a été modifiée. Le script `supabase/audit/verify-budget-services-readonly.sql` fournit les requêtes de vérification.
