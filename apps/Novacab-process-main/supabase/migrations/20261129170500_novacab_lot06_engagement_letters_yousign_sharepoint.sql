-- NOVACAB — LOT 6 : lettres de mission, Yousign et index SharePoint
-- Yousign : seule la synchronisation serveur après lecture de l'API fournisseur
-- peut faire passer une mission à signed.
BEGIN;

-- La RPC de signature est réservée à la clé service_role.
CREATE OR REPLACE FUNCTION public.ldm_yousign_mark_signed(
  p_mission uuid,
  p_provider_status text,
  p_signed_at timestamptz,
  p_actor_user_id uuid
)
RETURNS public.missions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE m public.missions;
BEGIN
  IF coalesce(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'Synchronisation Yousign réservée au service serveur.' USING errcode='42501';
  END IF;
  IF p_provider_status IS NULL OR length(p_provider_status)>80 THEN
    RAISE EXCEPTION 'État fournisseur invalide.' USING errcode='22023';
  END IF;
  SELECT * INTO m FROM public.missions WHERE id=p_mission FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mission introuvable.' USING errcode='P0002'; END IF;
  IF m.status NOT IN ('sent','viewed','signed') THEN
    RAISE EXCEPTION 'La mission doit être envoyée avant la synchronisation de signature.' USING errcode='42501';
  END IF;
  IF p_actor_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=p_actor_user_id AND t.portefeuille_id::text=m.portefeuille_id
      AND lower(coalesce(t.statut,'actif'))='actif') THEN
    RAISE EXCEPTION 'L’utilisateur initiateur n’appartient pas au portefeuille actif de la mission.' USING errcode='42501';
  END IF;
  IF p_provider_status='done' THEN
    PERFORM pg_catalog.set_config('pilotage.transition','on',true);
    UPDATE public.missions
      SET signature_provider_status=p_provider_status,
          status='signed',
          signed_at=coalesce(signed_at,p_signed_at,now())
    WHERE id=m.id AND status<>'signed'
    RETURNING * INTO m;
    IF NOT FOUND THEN
      SELECT * INTO m FROM public.missions WHERE id=p_mission;
    ELSE
      INSERT INTO public.mission_audit_logs(mission_id,user_id,action_type,comment)
      VALUES (m.id,coalesce(p_actor_user_id,m.created_by_user_id),'YOUSIGN_SIGNED','Signature confirmée par consultation authentifiée de l’API Yousign.');
    END IF;
  ELSE
    UPDATE public.missions SET signature_provider_status=p_provider_status
    WHERE id=m.id RETURNING * INTO m;
  END IF;
  RETURN m;
END;
$function$;
-- Révoquer également l'ancienne surcharge à trois paramètres issue de 20261109.
REVOKE ALL ON FUNCTION public.ldm_yousign_mark_signed(uuid,text,timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ldm_yousign_mark_signed(uuid,text,timestamptz,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ldm_yousign_mark_signed(uuid,text,timestamptz,uuid) TO service_role;

-- Enregistrement atomique de la demande Yousign : l'appelant utilisateur est transmis
-- par l'Edge Function après contrôle de sa session et de l'accès à la mission.
CREATE OR REPLACE FUNCTION public.ldm_yousign_register_request(
  p_mission uuid,
  p_actor_user_id uuid,
  p_request_id text,
  p_recipient_email text,
  p_provider_status text,
  p_signature_link text DEFAULT NULL
) RETURNS public.missions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE m public.missions;
BEGIN
  IF coalesce(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'Enregistrement Yousign réservé au service serveur.' USING errcode='42501';
  END IF;
  IF p_actor_user_id IS NULL OR nullif(btrim(p_request_id),'') IS NULL
     OR coalesce(trim(p_recipient_email),'') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' THEN
    RAISE EXCEPTION 'Référence Yousign, utilisateur et destinataire valides obligatoires.' USING errcode='22023';
  END IF;
  SELECT * INTO m FROM public.missions WHERE id=p_mission FOR UPDATE;
  IF NOT FOUND OR m.status<>'approved' THEN
    RAISE EXCEPTION 'Seule une mission approuvée peut être envoyée à la signature.' USING errcode='42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.team t WHERE t.auth_user_id=p_actor_user_id
    AND t.portefeuille_id::text=m.portefeuille_id AND lower(coalesce(t.statut,'actif'))='actif') THEN
    RAISE EXCEPTION 'L’utilisateur initiateur n’appartient pas au portefeuille actif de la mission.' USING errcode='42501';
  END IF;
  PERFORM pg_catalog.set_config('pilotage.transition','on',true);
  UPDATE public.missions SET
    yousign_procedure_id=btrim(p_request_id),
    signature_reference=btrim(p_request_id),
    recipient_email=lower(trim(p_recipient_email)),
    signature_provider_status=coalesce(nullif(p_provider_status,''),'ongoing'),
    signature_link=nullif(p_signature_link,''),
    status='sent',sent_at=coalesce(sent_at,now())
  WHERE id=p_mission RETURNING * INTO m;
  INSERT INTO public.mission_audit_logs(mission_id,user_id,action_type,comment)
  VALUES(m.id,p_actor_user_id,'SENT_TO_CLIENT','Demande de signature Yousign créée et activée.');
  RETURN m;
END;
$function$;
REVOKE ALL ON FUNCTION public.ldm_yousign_register_request(uuid,uuid,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ldm_yousign_register_request(uuid,uuid,text,text,text,text) TO service_role;

-- La fonction utilisateur peut enregistrer l'envoi, mais pas certifier la signature.
CREATE OR REPLACE FUNCTION public.ldm_delivery_transition(
  p_mission uuid,
  p_action text,
  p_comment text DEFAULT NULL,
  p_recipient_email text DEFAULT NULL,
  p_signature_reference text DEFAULT NULL,
  p_signed_document_path text DEFAULT NULL
) RETURNS public.missions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE m public.missions; v_new text; v_log text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  SELECT * INTO m FROM public.missions
  WHERE id=p_mission AND portefeuille_id=public.pilotage_my_portefeuille()
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mission introuvable.' USING errcode='42501'; END IF;

  IF p_action='send' THEN
    IF m.status<>'approved' THEN RAISE EXCEPTION 'Seule une lettre validée peut être envoyée.'; END IF;
    IF coalesce(trim(p_recipient_email),'') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' THEN
      RAISE EXCEPTION 'Une adresse e-mail destinataire valide est obligatoire.' USING errcode='22023';
    END IF;
    v_new:='sent'; v_log:='SENT_TO_CLIENT';
    PERFORM pg_catalog.set_config('pilotage.transition','on',true);
    UPDATE public.missions SET status=v_new,sent_at=coalesce(sent_at,now()),
      recipient_email=lower(trim(p_recipient_email)),signature_reference=nullif(trim(p_signature_reference),''),
      signed_document_path=NULL WHERE id=m.id RETURNING * INTO m;
  ELSIF p_action='sign' THEN
    RAISE EXCEPTION 'La signature ne peut être déclarée que par la synchronisation serveur Yousign.' USING errcode='42501';
  ELSE
    RAISE EXCEPTION 'Action de suivi inconnue : %',p_action USING errcode='22023';
  END IF;

  INSERT INTO public.mission_audit_logs(mission_id,user_id,action_type,comment)
  VALUES(m.id,auth.uid(),v_log,coalesce(p_comment,'Envoi externe enregistré'));
  RETURN m;
END;
$function$;
REVOKE ALL ON FUNCTION public.ldm_delivery_transition(uuid,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ldm_delivery_transition(uuid,text,text,text,text,text) TO authenticated;

-- Index de documents SharePoint : il enregistre la présence et les métadonnées
-- du fichier ; il ne prétend pas prouver cryptographiquement les signatures.
CREATE TABLE IF NOT EXISTS public.pilotage_sharepoint_letter_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portefeuille_id text NOT NULL,
  client_id text NOT NULL,
  drive_id text NOT NULL,
  item_id text NOT NULL,
  file_name text NOT NULL,
  relative_path text NOT NULL,
  web_url text,
  e_tag text,
  modified_at timestamptz,
  detected_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  scan_status text NOT NULL DEFAULT 'detected' CHECK (scan_status IN ('detected','needs_review','matched','missing')),
  UNIQUE(drive_id,item_id)
);
CREATE INDEX IF NOT EXISTS pilotage_sharepoint_letter_documents_client_idx
  ON public.pilotage_sharepoint_letter_documents(portefeuille_id,client_id,modified_at DESC);
ALTER TABLE public.pilotage_sharepoint_letter_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pilotage_sharepoint_letter_documents_read ON public.pilotage_sharepoint_letter_documents;
CREATE POLICY pilotage_sharepoint_letter_documents_read
  ON public.pilotage_sharepoint_letter_documents FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.team t WHERE t.auth_user_id=auth.uid()
    AND coalesce(t.statut,'actif')='actif'
    AND t.portefeuille_id::text=pilotage_sharepoint_letter_documents.portefeuille_id)
    AND (public.is_super_admin() OR public.pilotage_can_access_client_id(pilotage_sharepoint_letter_documents.client_id)));
REVOKE ALL ON public.pilotage_sharepoint_letter_documents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pilotage_sharepoint_letter_documents TO authenticated;
GRANT ALL ON public.pilotage_sharepoint_letter_documents TO service_role;

CREATE TABLE IF NOT EXISTS public.pilotage_sharepoint_scan_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portefeuille_id text NOT NULL,
  started_by uuid,
  status text NOT NULL CHECK (status IN ('running','success','partial','error')),
  files_seen integer NOT NULL DEFAULT 0,
  files_matched integer NOT NULL DEFAULT 0,
  files_ambiguous integer NOT NULL DEFAULT 0,
  error_message text NOT NULL DEFAULT '',
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
ALTER TABLE public.pilotage_sharepoint_scan_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pilotage_sharepoint_scan_runs_read ON public.pilotage_sharepoint_scan_runs;
CREATE POLICY pilotage_sharepoint_scan_runs_read ON public.pilotage_sharepoint_scan_runs
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND coalesce(t.statut,'actif')='actif'
      AND t.portefeuille_id::text=pilotage_sharepoint_scan_runs.portefeuille_id
      AND (lower(coalesce(t.role,'')) IN ('admin','expert','associe','super_admin')
        OR coalesce(t.roles,ARRAY[]::text[]) && ARRAY['admin','expert','associe','super_admin']::text[])));
REVOKE ALL ON public.pilotage_sharepoint_scan_runs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pilotage_sharepoint_scan_runs TO authenticated;
GRANT ALL ON public.pilotage_sharepoint_scan_runs TO service_role;

COMMENT ON TABLE public.pilotage_sharepoint_letter_documents IS
  'Index des fichiers détectés dans SharePoint sous DP/Lettre de mission. Détection de présence uniquement, pas preuve de signature.';
NOTIFY pgrst,'reload schema';
COMMIT;
