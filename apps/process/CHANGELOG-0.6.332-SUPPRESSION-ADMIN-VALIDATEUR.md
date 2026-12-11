# Novacab Process 0.6.332 — Validation des suppressions par les administrateurs

- Autorise explicitement les rôles `admin`, `administrateur` et `administrator` à consulter et valider les demandes de suppression définitive, en plus des experts et associés.
- Normalise la casse, les espaces et les tirets dans les rôles côté SQL.
- Maintient les contrôles : demandeur différent du valideur, même portefeuille (sauf super-administrateur), confirmation exacte du nom et audit.
- Aucun changement de données ou de migration appliquée en production : la migration doit être examinée puis exécutée sur Supabase avant déploiement.
