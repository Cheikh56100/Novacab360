# Novacab Process 0.6.224 — sécurisation des lettres de mission

- Les fonctions `pilotage_my_portefeuille()` et `pilotage_my_roles()` ne prennent désormais en compte que les fiches `team` actives de l'utilisateur connecté.
- Un compte dont la fiche d'équipe est inactive ne récupère donc plus son portefeuille ni ses rôles via les fonctions d'identité utilisées par les politiques RLS et les transitions des lettres de mission.
- Correctif réalisé par migration additive : aucune table, donnée métier ou policy existante n'est supprimée.
- Ajout de tests statiques dédiés aux deux fonctions SQL et à la non-destructivité de la migration.
- Vérification locale : 554 tests réussis, 0 échec, 1 test ignoré (555 tests au total).
- Migration à appliquer dans Supabase après revue ; elle n'a pas été exécutée sur le projet distant.
