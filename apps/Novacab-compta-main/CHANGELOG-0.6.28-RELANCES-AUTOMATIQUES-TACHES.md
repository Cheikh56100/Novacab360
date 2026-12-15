# Novacab Compta 0.6.28 — Relances automatiques des tâches

- Ajout d'une migration Supabase déclenchant automatiquement quatre jalons à chaque nouvelle tâche : J+7, J+15, J+30 et J+45 après la date de création.
- Les jalons sont rattachés au portefeuille et à l'identifiant de la tâche ; la contrainte unique rend la génération idempotente.
- Le traitement crée une notification destinée au compte Supabase du responsable actif de la tâche (`team.auth_user_id`).
- Les tâches terminées ou archivées ne génèrent pas de notification ; si aucun responsable actif n'est trouvé, le jalon reste en attente pour une nouvelle tentative.
- La fonction de traitement est réservée au rôle `service_role`.

## Installation

Exécuter une seule fois `supabase/20261124_tasks_followups_automation.sql` dans le SQL Editor du projet Supabase partagé.

Puis configurer une exécution quotidienne de `select public.process_due_automation_runs(500);` via Supabase Cron ou un ordonnanceur serveur sécurisé. L'extension `pg_cron` n'étant pas présente dans l'audit du 24/11/2026, cette planification n'est pas activée par la migration.
