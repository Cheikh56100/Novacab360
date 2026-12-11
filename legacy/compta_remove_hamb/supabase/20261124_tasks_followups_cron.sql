-- NOVACAB COMPTA — Planification quotidienne des relances
-- Prérequis : activer l'extension pg_cron dans Supabase > Database > Extensions.
-- Exécuter ensuite ce script dans le SQL Editor.
-- Le traitement est lancé chaque jour à 06:05 UTC (07:05 en hiver / 08:05 en été en France).

DO $$
BEGIN
  IF to_regnamespace('cron') IS NULL THEN
    RAISE EXCEPTION 'Le schéma cron est introuvable. Activez d’abord l’extension pg_cron dans Supabase > Database > Extensions.';
  END IF;
  IF to_regprocedure('public.process_due_automation_runs(integer)') IS NULL THEN
    RAISE EXCEPTION 'La fonction public.process_due_automation_runs(integer) est introuvable. Exécutez d’abord la migration des relances.';
  END IF;
END
$$;

-- Évite de créer plusieurs tâches si le script est exécuté à nouveau.
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'novacab-task-followups-daily';

SELECT cron.schedule(
  'novacab-task-followups-daily',
  '5 6 * * *',
  $job$SELECT public.process_due_automation_runs(500);$job$
);

-- Vérification : doit afficher une seule ligne active pour ce job.
SELECT jobid, jobname, schedule, command, active
FROM cron.job
WHERE jobname = 'novacab-task-followups-daily';
