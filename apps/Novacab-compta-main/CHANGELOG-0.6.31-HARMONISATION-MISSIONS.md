# Novacab Compta 0.6.31 — Harmonisation des missions et tâches

- Les missions sociales et juridiques sont lues et écrites dans `novacab_missions`.
- Les tâches sont partagées via `novacab_mission_tasks` et leur historique via `novacab_mission_events`.
- Les champs du workflow Compta (attente, contrôle, documents, retours, temps prévu et problème) sont adaptés aux colonnes du référentiel commun ; les événements métier sont conservés dans le journal.
- L'archivage utilise `archived_at` au lieu d'une suppression physique.
- Les vues de suivi, alertes et dossiers sensibles consomment le référentiel commun.
- Le tableau Temps & Activité charge désormais les missions du référentiel commun.

Attention : la relation SQL de `mission_time_entries.mission_id` avec `novacab_missions.id` doit être confirmée dans la base active avant de valider les saisies de temps liées à une nouvelle mission. Le code historique livré dans l'archive Compta référençait encore `other_missions(id)`.

Aucune migration SQL n'est incluse ni requise pour les trois tables communes, déjà présentes dans Supabase selon le contrôle fourni.
