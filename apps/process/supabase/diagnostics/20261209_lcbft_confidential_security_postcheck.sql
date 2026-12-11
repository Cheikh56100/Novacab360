-- Diagnostic post-migration 0.6.39 — lecture seule.
-- À exécuter après 20261209_pilotage_lcbft_confidential_security_hardening.sql.

-- 1) Les policies doivent inclure les contrôles de rattachement attendus.
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'lcbft_confidential_declarations',
    'lcbft_confidential_declaration_history',
    'lcbft_confidential_declaration_access_log'
  )
order by tablename, policyname;

-- 2) Les fonctions de trigger ne doivent plus être exécutables par les rôles API.
select
  p.proname as function_name,
  pg_get_userbyid(p.proowner) as function_owner,
  p.prosecdef as security_definer,
  p.proconfig as configuration,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'lcbft_confidential_declaration_audit',
    'lcbft_confidential_declaration_touch',
    'lcbft_log_confidential_declaration_access'
  )
order by p.proname;

-- 3) Les snapshots ne doivent plus contenir les deux champs exclus.
select count(*) as snapshots_containing_sensitive_fields
from public.lcbft_confidential_declaration_history
where snapshot ?| array['restricted_note', 'secure_vault_reference'];

-- 4) Privilèges directs sur les tables confidentielles et le journal d'accès.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'lcbft_confidential_declarations',
    'lcbft_confidential_declaration_history',
    'lcbft_confidential_declaration_access_log'
  )
  and grantee in ('anon', 'authenticated', 'public')
order by table_name, grantee, privilege_type;
