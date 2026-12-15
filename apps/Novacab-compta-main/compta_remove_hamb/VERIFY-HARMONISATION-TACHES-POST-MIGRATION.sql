-- NOVACAB — Vérification en lecture seule après installation de l'extension des tâches communes

-- 1. Colonnes attendues
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'novacab_mission_tasks' AND column_name IN
      ('mission_id','client_id','category','start_time','duration_minutes','expected_item','recurrence','recurrence_end','archived_at'))
    OR
    (table_name = 'novacab_mission_events' AND column_name = 'task_id')
  )
ORDER BY table_name, ordinal_position;

-- 2. État RLS et policies
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced,
  p.policyname,
  p.cmd,
  p.qual AS using_expression,
  p.with_check AS with_check_expression
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policies p
  ON p.schemaname = n.nspname
 AND p.tablename = c.relname
WHERE n.nspname = 'public'
  AND c.relname IN ('novacab_mission_tasks','novacab_mission_events')
ORDER BY c.relname, p.policyname;

-- 3. Triggers du référentiel commun et de l'ancienne table
SELECT
  c.relname AS table_name,
  t.tgname AS trigger_name,
  pg_get_triggerdef(t.oid) AS trigger_definition,
  p.proname AS function_name
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE n.nspname = 'public'
  AND c.relname IN ('tasks','novacab_mission_tasks')
  AND NOT t.tgisinternal
ORDER BY c.relname, t.tgname;

-- 4. Fonction de traitement et cron existant
SELECT pg_get_functiondef('public.process_due_automation_runs(integer)'::regprocedure);

SELECT jobid, jobname, schedule, command, active
FROM cron.job
WHERE jobname = 'novacab-task-followups-daily';

-- 5. Présence des nouvelles fonctions de contrôle et de planification
SELECT
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'novacab_can_access_autonomous_task_context',
    'novacab_can_access_shared_task_event',
    'novacab_schedule_shared_task_followups',
    'process_due_automation_runs'
  )
ORDER BY p.proname;
