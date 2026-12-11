-- NOVACAB 360 - Diagnostic Supabase en lecture seule
-- Aucune écriture, aucun CREATE/ALTER/DROP/INSERT/UPDATE/DELETE.
-- À exécuter dans le SQL Editor du projet Supabase réellement partagé.
-- Exporter les résultats avant toute consolidation de migrations.

-- 1) Référence du projet et version PostgreSQL
SELECT current_database() AS database_name,
       current_user AS execution_role,
       version() AS postgres_version;

-- 2) Tables publiques et état RLS réel
SELECT n.nspname AS schema_name,
       c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS rls_forced,
       pg_get_userbyid(c.relowner) AS table_owner
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p')
  AND n.nspname = 'public'
ORDER BY c.relname;

-- 3) Politiques RLS réellement installées
SELECT schemaname, tablename, policyname, permissive,
       roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 4) Fonctions SECURITY DEFINER et configuration search_path
SELECT n.nspname AS schema_name,
       p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS identity_arguments,
       p.prosecdef AS security_definer,
       p.proconfig AS function_settings,
       pg_get_userbyid(p.proowner) AS function_owner
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname, identity_arguments;

-- 5) Rôles sensibles et capacité de contournement RLS
SELECT rolname, rolsuper, rolcreaterole, rolcreatedb,
       rolreplication, rolbypassrls, rolcanlogin
FROM pg_roles
WHERE rolname IN ('anon', 'authenticated', 'service_role', 'postgres')
   OR rolbypassrls = true
ORDER BY rolname;

-- 6) Droits explicites sur les tables publiques
SELECT table_schema, table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
ORDER BY table_name, grantee, privilege_type;

-- 7) Historique des migrations Supabase.
-- À exécuter uniquement si la table existe dans ce projet.
-- SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;

-- 8) Objets publics exposés : vues et vues matérialisées
SELECT schemaname, viewname AS object_name, 'VIEW' AS object_type
FROM pg_views WHERE schemaname = 'public'
UNION ALL
SELECT schemaname, matviewname AS object_name, 'MATERIALIZED VIEW' AS object_type
FROM pg_matviews WHERE schemaname = 'public'
ORDER BY object_type, object_name;
