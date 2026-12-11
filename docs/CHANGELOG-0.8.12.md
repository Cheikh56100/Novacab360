# NOVACAB 360 — Changelog 0.8.12

## Réconciliation SQL du modèle budgétaire

- Reconstitution du fichier source de la migration distante `20261210215852_novacab360_budget_service_active_unique_20261210.sql` à partir de l'index réellement observé : `process_client_budget_services_one_active_per_service`.
- Conservation du Lot 5 d'origine dans `supabase/reference/budgets/` avec avertissement explicite : référence historique, ne pas réappliquer.
- Archivage des définitions live des deux RPC budgétaires avec leurs contrôles NULL et leur `search_path` fixé.
- Ajout d'un script de vérification SQL strictement en lecture seule pour les tables, index, RLS, ACL, RPC et qualité des données.
- Documentation des contraintes de schéma, politiques, privilèges et limites de migration.

## Vérifications Supabase en lecture seule — 11/12/2026

- 2 tables présentes, RLS activée sur les deux.
- `authenticated` : SELECT autorisé, INSERT/UPDATE/DELETE refusés. `anon` : SELECT refusé.
- 2 RPC présentes, SECURITY DEFINER avec `search_path` fixé ; EXECUTE pour `authenticated`, refusé à `anon` et `PUBLIC`.
- Données : 1 prestation, 1 événement `activated`, 0 dossier orphelin, 0 doublon actif, 0 fréquence incohérente, 0 période invalide et 0 chevauchement.
- Aucune migration, donnée ou permission Supabase modifiée.

## Tests et limites

- Le code applicatif et les règles budgétaires ne changent pas dans cette tranche ; seule la traçabilité SQL et sa documentation sont complétées.
- Builds Vite non exécutés dans cet environnement.
- Aucune migration appliquée et aucun déploiement applicatif effectué.
