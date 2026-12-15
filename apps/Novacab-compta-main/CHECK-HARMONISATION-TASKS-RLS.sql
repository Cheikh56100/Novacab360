-- Contrôle en lecture seule avant d'appliquer l'extension des tâches autonomes.
-- Ce script n'effectue aucune modification.

-- 1. RLS activé ou non sur les tables communes.
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public'
  and c.relname in ('novacab_mission_tasks','novacab_mission_events')
order by c.relname;

-- 2. Politiques RLS actuelles.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname='public'
  and tablename in ('novacab_mission_tasks','novacab_mission_events')
order by tablename, policyname;

-- 3. Contraintes et clés étrangères actuelles.
select c.conrelid::regclass as table_name, c.conname as constraint_name,
       c.contype as constraint_type, pg_get_constraintdef(c.oid) as definition
from pg_constraint c
where c.conrelid in (
  'public.novacab_mission_tasks'::regclass,
  'public.novacab_mission_events'::regclass
)
order by table_name::text, constraint_type, constraint_name;

-- 4. Colonnes déjà présentes (utile pour confirmer l'absence de collision).
select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema='public'
  and table_name in ('novacab_mission_tasks','novacab_mission_events')
order by table_name, ordinal_position;
