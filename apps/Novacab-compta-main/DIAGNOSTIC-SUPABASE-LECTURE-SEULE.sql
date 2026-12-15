-- Novacab — inventaire Supabase en lecture seule
-- À exécuter dans Supabase SQL Editor sur le projet partagé.
-- Ne modifie aucune table, politique, fonction, migration ou donnée.

-- 1) Historique des migrations réellement enregistrées
select version, name
from supabase_migrations.schema_migrations
order by version, name;

-- 2) Tables applicatives présentes dans public
select table_schema, table_name
from information_schema.tables
where table_schema = 'public'
  and table_type = 'BASE TABLE'
order by table_name;

-- 3) Colonnes utiles des tables partagées / passerelles Novacab
select table_name, ordinal_position, column_name, data_type, udt_name, is_nullable
from information_schema.columns
where table_schema = 'public'
  and (
    table_name in ('clients', 'pilotage_client_profiles', 'ldm_prospects',
                   'pilotage_dossier_reprises', 'pilotage_dossier_reprise_events',
                   'pilotage_depots_bilans', 'pilotage_depots_bilans_exercices',
                   'process_client_budgets', 'pilotage_ago_records',
                   'pilotage_fins_mission', 'pilotage_fin_mission_events')
    or table_name like 'pilotage_%'
    or table_name like 'documentary_%'
  )
order by table_name, ordinal_position;

-- 4) Fonctions RPC publiques liées à Novacab / passerelles
select n.nspname as schema_name,
       p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       pg_get_function_result(p.oid) as return_type,
       p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname like 'pilotage_%' or p.proname like 'ldm_%')
order by p.proname, arguments;

-- 5) Politiques RLS et activation RLS
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- 6) Buckets Storage (métadonnées uniquement)
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by name;

-- 7) Tâches planifiées : renvoie un résultat vide si pg_cron n'est pas installé
select extname from pg_extension where extname = 'pg_cron';
select to_regclass('cron.job') as cron_job_catalog;
-- Si cron_job_catalog n'est pas NULL, exécuter séparément :
-- select jobid, schedule, command, active from cron.job order by jobid;
