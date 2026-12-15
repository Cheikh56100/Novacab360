-- Contrôle en lecture seule : contraintes de statut et clés étrangères
-- Ne modifie aucune donnée ni aucun objet Supabase.
SELECT
  c.conrelid::regclass AS table_name,
  c.conname AS constraint_name,
  c.contype AS constraint_type,
  pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint c
WHERE c.conrelid IN (
  'public.novacab_missions'::regclass,
  'public.novacab_mission_tasks'::regclass,
  'public.novacab_mission_events'::regclass,
  'public.mission_time_entries'::regclass
)
ORDER BY table_name::text, constraint_type, constraint_name;
