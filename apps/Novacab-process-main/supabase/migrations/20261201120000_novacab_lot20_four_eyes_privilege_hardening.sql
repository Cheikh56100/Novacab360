-- NOVACAB CORE — LOT 20
-- Durcissement des privilèges SQL autour de la suppression définitive des clients.
-- À exécuter après sauvegarde et validation en environnement de préproduction.
-- Cette migration ne supprime aucune donnée métier.

BEGIN;

-- 0. Préconditions : ne jamais appliquer silencieusement sur un schéma différent.
DO $preflight$
BEGIN
  IF to_regclass('public.clients') IS NULL THEN
    RAISE EXCEPTION 'LOT 20 interrompu : public.clients est introuvable';
  END IF;
  IF to_regprocedure('public.pilotage_delete_client_permanently_execute(text,text)') IS NULL THEN
    RAISE EXCEPTION 'LOT 20 interrompu : fonction interne de suppression introuvable';
  END IF;
  IF to_regprocedure('public.pilotage_approve_client_permanent_deletion(uuid,text,text)') IS NULL THEN
    RAISE EXCEPTION 'LOT 20 interrompu : fonction de validation à quatre yeux introuvable';
  END IF;
  IF to_regprocedure('public.delete_empty_portefeuille(text)') IS NULL THEN
    RAISE EXCEPTION 'LOT 20 interrompu : fonction delete_empty_portefeuille(text) introuvable';
  END IF;
  IF (SELECT p.proowner FROM pg_proc p WHERE p.oid = to_regprocedure('public.pilotage_delete_client_permanently_execute(text,text)'))
     IS DISTINCT FROM
     (SELECT p.proowner FROM pg_proc p WHERE p.oid = to_regprocedure('public.pilotage_approve_client_permanent_deletion(uuid,text,text)')) THEN
    RAISE EXCEPTION 'LOT 20 interrompu : la fonction interne et la fonction d''approbation n''ont pas le même propriétaire SECURITY DEFINER';
  END IF;
END;
$preflight$;

-- 1. Retirer les privilèges anonymes sur clients.
-- Les accès applicatifs attendus passent par authenticated et les politiques RLS.
REVOKE ALL PRIVILEGES ON TABLE public.clients FROM PUBLIC, anon;

-- 2. Aucun rôle API utilisateur ne doit pouvoir supprimer/tronquer directement clients.
-- TRUNCATE contourne RLS ; DELETE direct contournerait le circuit à quatre yeux.
REVOKE DELETE, TRUNCATE ON TABLE public.clients FROM PUBLIC, anon, authenticated;

-- 3. Supprimer la policy permissive qui autorisait le DELETE direct de certains profils.
DROP POLICY IF EXISTS novacab_clients_strict_delete ON public.clients;

-- 4. La fonction physique est une fonction interne appelée par la RPC SECURITY DEFINER
-- d'approbation. Elle ne doit pas être directement exposée aux rôles API.
REVOKE ALL PRIVILEGES ON FUNCTION public.pilotage_delete_client_permanently_execute(text,text)
  FROM PUBLIC, anon, authenticated, service_role;

-- 5. La suppression d'un portefeuille ne doit pas constituer une voie de contournement
-- permettant de supprimer en masse ses clients sans validation à quatre yeux.
-- Aucun appel à cette RPC n'a été trouvé dans les sources Process/Compta auditées.
-- La fonction reste présente pour conservation historique, mais devient non exposée.
REVOKE ALL PRIVILEGES ON FUNCTION public.delete_empty_portefeuille(text)
  FROM PUBLIC, anon, authenticated, service_role;

-- 6. Vérifications bloquantes dans la transaction : en cas d'échec, tout est annulé.
DO $verify$
BEGIN
  IF has_table_privilege('anon', 'public.clients', 'SELECT')
     OR has_table_privilege('anon', 'public.clients', 'INSERT')
     OR has_table_privilege('anon', 'public.clients', 'UPDATE')
     OR has_table_privilege('anon', 'public.clients', 'DELETE')
     OR has_table_privilege('anon', 'public.clients', 'TRUNCATE') THEN
    RAISE EXCEPTION 'LOT 20 : anon conserve un privilège sur public.clients';
  END IF;

  IF has_table_privilege('authenticated', 'public.clients', 'DELETE')
     OR has_table_privilege('authenticated', 'public.clients', 'TRUNCATE') THEN
    RAISE EXCEPTION 'LOT 20 : authenticated conserve DELETE ou TRUNCATE sur public.clients';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'clients'
      AND cmd IN ('DELETE', 'ALL')
      AND roles @> ARRAY['authenticated']::name[]
  ) THEN
    RAISE EXCEPTION 'LOT 20 : une policy DELETE/ALL authenticated subsiste sur public.clients';
  END IF;

  IF has_function_privilege('anon', 'public.pilotage_delete_client_permanently_execute(text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.pilotage_delete_client_permanently_execute(text,text)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.pilotage_delete_client_permanently_execute(text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'LOT 20 : la fonction physique de suppression reste directement exécutable par un rôle API';
  END IF;

  IF has_function_privilege('anon', 'public.delete_empty_portefeuille(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.delete_empty_portefeuille(text)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.delete_empty_portefeuille(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'LOT 20 : delete_empty_portefeuille reste exécutable par un rôle API';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.pilotage_request_client_permanent_deletion(text,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.pilotage_approve_client_permanent_deletion(uuid,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'LOT 20 : le circuit applicatif demande/validation à quatre yeux n''est plus accessible à authenticated';
  END IF;
END;
$verify$;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Contrôles post-déploiement complémentaires (lecture seule) :
-- SELECT grantee, privilege_type FROM information_schema.role_table_grants
-- WHERE table_schema='public' AND table_name='clients' ORDER BY grantee, privilege_type;
-- SELECT routine_name, grantee, privilege_type FROM information_schema.role_routine_grants
-- WHERE specific_schema='public' AND routine_name IN
-- ('pilotage_request_client_permanent_deletion','pilotage_approve_client_permanent_deletion',
--  'pilotage_delete_client_permanently_execute','delete_empty_portefeuille')
-- ORDER BY routine_name, grantee, privilege_type;
-- SELECT policyname, cmd, roles FROM pg_policies WHERE schemaname='public' AND tablename='clients';
