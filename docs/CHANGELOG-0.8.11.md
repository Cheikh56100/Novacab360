# NOVACAB 360 — Changelog 0.8.11

## Budgets et prestations mutualisés dans NOVACAB CORE

- Création du package `@novacab/budgets`.
- Centralisation du catalogue des cinq prestations, des calculs HT/TTC, des règles d'affichage mensuel/annuel et de l'agrégation des prestations versionnées.
- Création d'un dépôt Supabase partagé avec client injecté ; Process et Compta gardent des façades de compatibilité.
- Les anciennes lignes budgétaires ne sont pas additionnées aux prestations versionnées pour un même dossier/exercice.
- Bilan et AG/AGO restent des prestations indépendantes dans le détail ; le sous-total historique « comptabilité avec AGO inclus » les intègre avec comptabilité et BOX.
- Les dossiers annuels ou dont le mode reste à confirmer ne contribuent pas aux totaux mensuels.
- Les dates d'effet et la sécurité d'écriture restent imposées par les RPC Supabase.

## Vérification Supabase en lecture seule

- Tables `process_client_budget_services` et `process_client_budget_service_events` présentes, RLS activée.
- `authenticated` : SELECT autorisé, INSERT/UPDATE/DELETE refusés ; `anon` : SELECT refusé.
- RPC d'écriture et de calcul annuel présentes ; `SECURITY DEFINER`, `search_path` fixé, exécution autorisée à `authenticated`, refusée à `anon` et `PUBLIC`.
- Aucune migration ni donnée Supabase modifiée pendant cette tranche.
- Le Lot 5 historique et la migration d'index unique distante doivent encore être réconciliés dans les sources avant toute évolution SQL.

## Tests

- CORE : 60 réussis, 0 échec.
- Process : 766 réussis, 1 ignoré, 0 échec.
- Compta : 320 réussis, 0 échec.
- Total : **1 146 réussis, 1 ignoré, 0 échec**.
- Builds Vite non exécutés dans cet environnement ; aucun déploiement applicatif effectué.
