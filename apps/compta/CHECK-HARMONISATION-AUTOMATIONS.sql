-- NOVACAB — Contrôle en lecture seule avant migration des tâches communes
-- Ne modifie aucune donnée, policy, fonction ou planification.

WITH
tables_info AS (
  SELECT
    'TABLES'::text AS section,
    x.table_name AS object_name,
    jsonb_build_object('relation_exists', to_regclass('public.' || x.table_name) IS NOT NULL) AS details
  FROM (VALUES ('automation_runs'), ('notifications'), ('team')) AS x(table_name)
),
columns_info AS (
  SELECT
    'COLUMNS'::text AS section,
    c.table_name AS object_name,
    jsonb_build_object(
      'column', c.column_name,
      'data_type', c.data_type,
      'udt_name', c.udt_name,
      'is_nullable', c.is_nullable,
      'column_default', c.column_default
    ) AS details
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name IN ('automation_runs', 'notifications', 'team')
),
constraints_info AS (
  SELECT
    'CONSTRAINTS'::text AS section,
    cl.relname AS object_name,
    jsonb_build_object(
      'constraint_name', con.conname,
      'constraint_type', con.contype,
      'definition', pg_get_constraintdef(con.oid)
    ) AS details
  FROM pg_constraint con
  JOIN pg_class cl ON cl.oid = con.conrelid
  JOIN pg_namespace ns ON ns.oid = cl.relnamespace
  WHERE ns.nspname = 'public'
    AND cl.relname IN ('automation_runs', 'notifications', 'team')
),
indexes_info AS (
  SELECT
    'INDEXES'::text AS section,
    tablename AS object_name,
    jsonb_build_object('index_name', indexname, 'definition', indexdef) AS details
  FROM pg_indexes
  WHERE schemaname = 'public'
    AND tablename IN ('automation_runs', 'notifications', 'team')
),
functions_info AS (
  SELECT
    'FUNCTIONS'::text AS section,
    p.proname AS object_name,
    jsonb_build_object(
      'arguments', pg_get_function_identity_arguments(p.oid),
      'definition', pg_get_functiondef(p.oid)
    ) AS details
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'pilotage_can_access_client_id',
      'pilotage_is_full_dossier_manager',
      'is_super_admin',
      'pilotage_my_portefeuille'
    )
),
cron_info AS (
  SELECT
    'CRON'::text AS section,
    'cron.job'::text AS object_name,
    jsonb_build_object('relation_exists', to_regclass('cron.job') IS NOT NULL) AS details
)
SELECT section, object_name, details
FROM (
  SELECT * FROM tables_info
  UNION ALL SELECT * FROM columns_info
  UNION ALL SELECT * FROM constraints_info
  UNION ALL SELECT * FROM indexes_info
  UNION ALL SELECT * FROM functions_info
  UNION ALL SELECT * FROM cron_info
) q
ORDER BY section, object_name, details::text;
