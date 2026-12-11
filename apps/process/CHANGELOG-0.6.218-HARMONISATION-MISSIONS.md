# Novacab Process 0.6.218 — Harmonisation des missions et tâches

- L'écran « Suivi des missions » lit et écrit désormais dans `novacab_missions`.
- Les tâches sont stockées dans `novacab_mission_tasks` avec responsable (`team.id`), statut, priorité, échéance et ordre.
- Les créations, modifications, changements de statut, tâches et archivages sont inscrits dans `novacab_mission_events`.
- L'archivage utilise `archived_at` ; aucune suppression physique des missions n'est effectuée.
- Le rapport opérationnel lit le nouveau référentiel au lieu de `pilotage_missions`.
- Les statuts Process sont convertis vers les statuts du référentiel commun.

Aucune migration SQL n'est incluse ni requise pour les trois tables, déjà présentes dans Supabase selon le contrôle fourni.
