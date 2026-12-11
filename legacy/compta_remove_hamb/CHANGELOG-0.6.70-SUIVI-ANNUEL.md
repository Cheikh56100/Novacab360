# Novacab Compta 0.6.70 — Suivi annuel

- Regroupement de Budgets clients, Suivi des dépôts de bilans et TVA & Fiscalité sous une entrée unique « Suivi annuel ».
- Ajout des onglets Budgets, Bilans et Fiscalité, avec Fiscalité sélectionnée par défaut.
- Mémorisation locale du dernier onglet utilisé, avec gestion des indisponibilités de `localStorage`.
- Redirection des anciens identifiants `tax`, `process-budgets`, `process-bilan` et `annual` vers leur onglet correspondant.
- Conservation des composants métier, de leurs propriétés, de leurs lectures/écritures existantes et du chargement du référentiel partagé.
- Aucun changement dans Novacab Process, Supabase, les migrations, les tables, les policies RLS ou les RPC.
