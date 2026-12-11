# Novacab Process 0.6.313 — Correctif des budgets par activité

- Les indicateurs lisent désormais les champs `activity.main_activity` et `activity.naf_label` du profil client partagé `pilotage_client_profiles`.
- Le code APE/NAF et le secteur sont également récupérés depuis le groupe `legal` du profil partagé.
- Le filtre Activité et le tableau Budgets par activité utilisent le même référentiel de profil client.
- Aucun écrasement ni modification des fiches clients : lecture seule des profils pour les indicateurs.
