-- Diagnostic en lecture seule de la configuration de l'espace confidentiel LCB-FT.
-- À exécuter dans le SQL Editor d'un environnement de recette.
-- Ne simule PAS les politiques RLS d'un utilisateur authentifié.

select c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('lcbft_confidential_declarations', 'lcbft_confidential_declaration_history')
order by c.relname;

select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('lcbft_confidential_declarations', 'lcbft_confidential_declaration_history')
order by tablename, policyname;

select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('lcbft_confidential_declarations', 'lcbft_confidential_declaration_history')
  and grantee in ('anon', 'authenticated', 'public')
order by table_name, grantee, privilege_type;

select event_object_table, trigger_name, event_manipulation, action_timing, action_statement
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table in ('lcbft_confidential_declarations', 'lcbft_confidential_declaration_history')
order by event_object_table, trigger_name;
