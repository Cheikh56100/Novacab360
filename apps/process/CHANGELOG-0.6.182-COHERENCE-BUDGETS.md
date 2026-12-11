# Novacab Process 0.6.182 — Cohérence budgets et dossiers

- Centralisation du chargement paginé des budgets Supabase dans un utilitaire partagé.
- La fiche client charge désormais tous les exercices budgétaires associés au client, sans se limiter à la première page.
- Le suivi des dépôts de bilans charge également toutes les lignes budgétaires au lieu d'une limite fixe de 5 000.
- Les erreurs de chargement des budgets dans la fiche client ne sont plus silencieusement masquées.
- Le module Budget réutilise le même mécanisme de pagination afin d'éviter les implémentations divergentes.
- Aucun changement de schéma ou de données Supabase.
