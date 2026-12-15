-- NOVACAB COMPTA / PROCESS — contrôle préalable des droits du centre de notifications.
-- Script en lecture seule : ne modifie aucune table, politique ou permission.
-- À exécuter dans Supabase SQL Editor avant la mise en production de la cloche.

-- 1) Vérifier l'existence de la table et l'activation de RLS.
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname = 'notifications';

-- 2) Examiner toutes les politiques qui s'appliquent à la table.
-- Attention : les politiques permissives PostgreSQL sont combinées par OR.
SELECT
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'notifications'
ORDER BY policyname;

-- 3) Vérifier les droits SQL du rôle authenticated.
SELECT
  has_table_privilege('authenticated', 'public.notifications', 'SELECT') AS authenticated_can_select,
  has_column_privilege('authenticated', 'public.notifications', 'lu', 'UPDATE') AS authenticated_can_update_lu,
  has_column_privilege('authenticated', 'public.notifications', 'read_at', 'UPDATE') AS authenticated_can_update_read_at;
