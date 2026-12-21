-- NOVACAB — LOT 3 : suppression définitive client à quatre yeux
-- Durcissement complémentaire de la migration candidate 20270126.
-- La fonction d'exécution interne existante est conservée : son corps complet
-- doit être comparé à la production avant toute publication.
BEGIN;

-- Fermer la voie directe PostgREST/SQL authenticated -> DELETE clients.
REVOKE DELETE, TRUNCATE ON TABLE public.clients FROM PUBLIC, anon, authenticated;

-- Retirer la policy de suppression directe connue dans l'audit.
-- Le privilège DELETE étant révoqué, aucune policy ne peut réouvrir ce chemin.
DROP POLICY IF EXISTS novacab_clients_strict_delete ON public.clients;

-- La fonction physique ne doit être appelable que par le rôle technique.
-- L'appel depuis pilotage_approve_client_permanent_deletion reste possible
-- parce que cette RPC SECURITY DEFINER s'exécute sous le propriétaire SQL.
REVOKE ALL ON FUNCTION public.pilotage_delete_client_permanently_execute(text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_delete_client_permanently_execute(text,text)
  TO service_role;

-- Le stub historique reste exposé pour renvoyer une erreur métier explicite ;
-- il ne doit jamais réaliser la suppression immédiate.
REVOKE ALL ON FUNCTION public.pilotage_delete_client_permanently(text,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_delete_client_permanently(text,text)
  TO authenticated;

-- Les demandes et approbations restent accessibles exclusivement par RPC.
REVOKE ALL ON TABLE public.pilotage_client_deletion_requests
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pilotage_request_client_permanent_deletion(text,text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pilotage_list_client_deletion_requests()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pilotage_approve_client_permanent_deletion(uuid,text,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_request_client_permanent_deletion(text,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_list_client_deletion_requests()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_approve_client_permanent_deletion(uuid,text,text)
  TO authenticated;

-- File durable de nettoyage Storage : la suppression SQL reste transactionnelle,
-- les fichiers non supprimés sont mis en attente de reprise sans bloquer l'audit.
CREATE TABLE IF NOT EXISTS public.pilotage_client_deletion_storage_cleanup (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.pilotage_client_deletion_requests(id) ON DELETE RESTRICT,
  portefeuille_id text NOT NULL,
  client_id text NOT NULL,
  bucket_id text NOT NULL,
  storage_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processed','failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE(request_id,bucket_id,storage_path)
);
CREATE INDEX IF NOT EXISTS pilotage_client_deletion_storage_cleanup_pending_idx
  ON public.pilotage_client_deletion_storage_cleanup(portefeuille_id,status,created_at)
  WHERE status IN ('pending','failed');
ALTER TABLE public.pilotage_client_deletion_storage_cleanup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilotage_client_deletion_storage_cleanup FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilotage_client_deletion_storage_cleanup TO service_role;

CREATE OR REPLACE FUNCTION public.pilotage_record_client_storage_cleanup(
  p_request_id uuid,p_paths text[],p_error text DEFAULT NULL
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE r public.pilotage_client_deletion_requests%ROWTYPE; v_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  SELECT * INTO r FROM public.pilotage_client_deletion_requests q
  WHERE q.id=p_request_id AND q.status='approved' AND q.decided_by=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Seul le valideur de la suppression peut enregistrer le nettoyage restant.' USING errcode='42501'; END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(coalesce(p_paths,ARRAY[]::text[])) AS paths(path)
    WHERE nullif(btrim(path),'') IS NOT NULL
      AND (left(btrim(path), length(r.portefeuille_id || '/' || r.client_id || '/'))
             <> r.portefeuille_id || '/' || r.client_id || '/'
           OR position('..' in btrim(path)) > 0
           OR position(chr(92) in btrim(path)) > 0)
  ) THEN
    RAISE EXCEPTION 'Un chemin de nettoyage ne correspond pas au dossier supprimé.' USING errcode='42501';
  END IF;
  INSERT INTO public.pilotage_client_deletion_storage_cleanup(
    request_id,portefeuille_id,client_id,bucket_id,storage_path,status,last_error
  )
  SELECT p_request_id,r.portefeuille_id,r.client_id,'pilotage-client-documents',btrim(path),'pending',left(coalesce(p_error,''),1000)
  FROM unnest(coalesce(p_paths,ARRAY[]::text[])) AS paths(path)
  WHERE nullif(btrim(path),'') IS NOT NULL
  ON CONFLICT(request_id,bucket_id,storage_path) DO UPDATE SET
    status='pending',last_error=left(coalesce(p_error,''),1000),updated_at=now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_record_client_storage_cleanup(uuid,text[],text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_record_client_storage_cleanup(uuid,text[],text) TO authenticated;

-- Défense supplémentaire : s'assurer qu'aucun rôle API n'a récupéré DELETE
-- via un grant direct sur la table après les migrations historiques.
DO $$
DECLARE v_priv boolean;
BEGIN
  SELECT has_table_privilege('authenticated','public.clients','DELETE') INTO v_priv;
  IF v_priv THEN RAISE EXCEPTION 'Contrôle bloquant : authenticated conserve DELETE sur public.clients'; END IF;
  SELECT has_table_privilege('anon','public.clients','DELETE') INTO v_priv;
  IF v_priv THEN RAISE EXCEPTION 'Contrôle bloquant : anon conserve DELETE sur public.clients'; END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
