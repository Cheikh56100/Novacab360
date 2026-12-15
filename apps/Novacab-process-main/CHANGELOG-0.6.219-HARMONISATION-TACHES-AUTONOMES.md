# Novacab Process 0.6.219 — Harmonisation des tâches autonomes et liées aux missions

- Le module Missions continue d'utiliser `novacab_missions` et `novacab_mission_tasks`.
- Les tâches retirées d'une mission sont archivées au lieu d'être supprimées physiquement.
- Les tâches liées à une mission portent désormais le `client_id` du dossier afin d'être correctement identifiées dans le Planning partagé.
- Les événements de tâches sont associés au `task_id` dans `novacab_mission_events`.
- Les tâches archivées ne sont plus chargées dans le portefeuille actif.
- Aucun changement des autres modules métier ni des règles d'accès globales.

L'extension SQL correspondante est livrée dans l'archive Compta. Son application et la validation RLS restent à effectuer dans Supabase après le contrôle en lecture seule fourni.
