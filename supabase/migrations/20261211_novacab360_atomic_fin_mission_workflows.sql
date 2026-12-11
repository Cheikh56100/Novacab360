-- NOVACAB 360 : opérations atomiques de fin de mission.
-- La demande et son événement sont écrits dans la même transaction.
BEGIN;

CREATE OR REPLACE FUNCTION public.pilotage_save_fin_mission(
  p_fin_mission_id uuid,
  p_portefeuille_id text,
  p_payload jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_actor public.team%ROWTYPE;
  v_mission public.pilotage_fins_mission%ROWTYPE;
  v_client public.clients%ROWTYPE;
  v_client_id text;
  v_client_name text;
  v_details jsonb;
  v_event_type text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.' USING errcode='42501';
  END IF;
  IF nullif(btrim(coalesce(p_portefeuille_id,'')),'') IS NULL OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Portefeuille et données de fin de mission obligatoires.' USING errcode='22023';
  END IF;

  SELECT * INTO v_actor
  FROM public.team t
  WHERE t.auth_user_id=auth.uid()
    AND lower(coalesce(t.statut,'actif'))='actif'
    AND (public.is_super_admin() OR t.portefeuille_id::text=p_portefeuille_id)
  ORDER BY t.created_at ASC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Accès au portefeuille refusé.' USING errcode='42501';
  END IF;

  v_client_id := nullif(btrim(coalesce(p_payload->>'client_id','')),'');
  v_client_name := nullif(btrim(coalesce(p_payload->>'client_name','')),'');
  v_details := coalesce(p_payload->'details','{}'::jsonb);
  IF jsonb_typeof(v_details) <> 'object' THEN
    RAISE EXCEPTION 'Les détails de clôture doivent être un objet.' USING errcode='22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_object_keys(v_details) AS k(key)
    WHERE k.key NOT IN (
      'reason','initiative','departure_category','decision_date','effective_date','notice_date',
      'notice_method','notice_reference','work_status','fees_status','documents_status',
      'transfer_to','archive_location','notes','lcbft_basis','lcbft_decision_date',
      'lcbft_decision_owner','lcbft_controls','lcbft_communication'
    )
  ) THEN
    RAISE EXCEPTION 'Un champ non autorisé est présent dans les détails de clôture.' USING errcode='22023';
  END IF;
  IF v_client_id IS NOT NULL THEN
    SELECT * INTO v_client FROM public.clients c
    WHERE c.id::text=v_client_id AND c.portefeuille_id::text=p_portefeuille_id
    FOR KEY SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Le client sélectionné est absent du portefeuille.' USING errcode='42501';
    END IF;
    v_client_name := coalesce(v_client_name,nullif(btrim(v_client.data->>'nom'),''),nullif(btrim(v_client.data->>'raisonSociale'),''));
  END IF;
  IF v_client_name IS NULL THEN
    RAISE EXCEPTION 'La dénomination du client est obligatoire.' USING errcode='22023';
  END IF;
  IF nullif(btrim(coalesce(v_details->>'effective_date','')),'') IS NULL THEN
    RAISE EXCEPTION 'La date effective de fin de mission est obligatoire.' USING errcode='22023';
  END IF;

  IF p_fin_mission_id IS NULL THEN
    INSERT INTO public.pilotage_fins_mission(
      portefeuille_id,client_id,client_name,details,status,created_by,updated_by
    ) VALUES (
      p_portefeuille_id,v_client_id,v_client_name,v_details,'draft',auth.uid(),auth.uid()
    ) RETURNING * INTO v_mission;
    v_event_type := 'created';
  ELSE
    SELECT * INTO v_mission FROM public.pilotage_fins_mission m
    WHERE m.id=p_fin_mission_id AND m.portefeuille_id=p_portefeuille_id
      AND m.deleted_at IS NULL
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Fin de mission introuvable ou déjà archivée.' USING errcode='P0002';
    END IF;
    UPDATE public.pilotage_fins_mission
    SET client_id=v_client_id,client_name=v_client_name,details=v_details,
        updated_by=auth.uid(),updated_at=now()
    WHERE id=p_fin_mission_id
    RETURNING * INTO v_mission;
    v_event_type := 'updated';
  END IF;

  INSERT INTO public.pilotage_fin_mission_events(
    portefeuille_id,fin_mission_id,event_type,description,created_by
  ) VALUES (
    p_portefeuille_id,v_mission.id,v_event_type,
    CASE WHEN v_event_type='created' THEN 'Dossier de fin de mission créé' ELSE 'Demande de fin de mission modifiée' END,
    auth.uid()
  );
  RETURN to_jsonb(v_mission);
END;
$function$;

CREATE OR REPLACE FUNCTION public.pilotage_archive_fin_mission_request(p_fin_mission_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_actor public.team%ROWTYPE;
  v_mission public.pilotage_fins_mission%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.' USING errcode='42501';
  END IF;
  -- Lire le portefeuille sans verrou, vérifier le membre, puis verrouiller la ligne.
  -- Cela évite qu'un utilisateur hors portefeuille puisse verrouiller un dossier connu.
  SELECT * INTO v_mission FROM public.pilotage_fins_mission m
  WHERE m.id=p_fin_mission_id AND m.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fin de mission introuvable ou déjà archivée.' USING errcode='P0002';
  END IF;
  SELECT * INTO v_actor FROM public.team t
  WHERE t.auth_user_id=auth.uid()
    AND lower(coalesce(t.statut,'actif'))='actif'
    AND (public.is_super_admin() OR t.portefeuille_id::text=v_mission.portefeuille_id)
  ORDER BY t.created_at ASC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Accès au portefeuille refusé.' USING errcode='42501';
  END IF;
  SELECT * INTO v_mission FROM public.pilotage_fins_mission m
  WHERE m.id=p_fin_mission_id AND m.portefeuille_id=v_mission.portefeuille_id AND m.deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La demande a été modifiée ou archivée entre-temps.' USING errcode='40001';
  END IF;

  UPDATE public.pilotage_fins_mission
  SET deleted_at=now(),deleted_by=auth.uid(),updated_by=auth.uid(),updated_at=now()
  WHERE id=p_fin_mission_id AND deleted_at IS NULL
  RETURNING * INTO v_mission;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La demande a déjà été archivée.' USING errcode='40001';
  END IF;
  INSERT INTO public.pilotage_fin_mission_events(
    portefeuille_id,fin_mission_id,event_type,description,created_by
  ) VALUES (
    v_mission.portefeuille_id,v_mission.id,'deleted',
    'Demande de fin de mission supprimée (archivage logique)',auth.uid()
  );
  RETURN jsonb_build_object('success',true,'id',v_mission.id,'deleted_at',v_mission.deleted_at);
END;
$function$;

-- Les opérations d'écriture passent désormais par les RPC atomiques.
REVOKE ALL ON public.pilotage_fins_mission FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pilotage_fins_mission TO authenticated;
REVOKE ALL ON public.pilotage_fin_mission_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pilotage_fin_mission_events TO authenticated;

CREATE OR REPLACE FUNCTION public.pilotage_guard_archived_fin_mission_status()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $guard$
BEGIN
  IF OLD.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Une demande de fin de mission archivée ne peut plus changer de statut.' USING errcode='42501';
  END IF;
  RETURN NEW;
END;
$guard$;
DROP TRIGGER IF EXISTS pilotage_guard_archived_fin_mission_status ON public.pilotage_fins_mission;
CREATE TRIGGER pilotage_guard_archived_fin_mission_status
BEFORE UPDATE OF status ON public.pilotage_fins_mission
FOR EACH ROW EXECUTE FUNCTION public.pilotage_guard_archived_fin_mission_status();
REVOKE ALL ON FUNCTION public.pilotage_save_fin_mission(uuid,text,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pilotage_archive_fin_mission_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_save_fin_mission(uuid,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_archive_fin_mission_request(uuid) TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
