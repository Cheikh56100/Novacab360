-- Clôture de mission : synchronisation atomique avec le registre des clients.
-- Une mission n'archive le client que lorsqu'elle passe à l'état « closed ».
-- La réouverture de cette même mission restaure le statut antérieur du dossier.

CREATE OR REPLACE FUNCTION public.pilotage_update_fin_mission_status(
  p_fin_mission_id uuid,
  p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
DECLARE
  v_actor public.team%rowtype;
  v_mission public.pilotage_fins_mission%rowtype;
  v_client public.clients%rowtype;
  v_marker jsonb;
  v_data jsonb;
  v_actor_name text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise' USING errcode = '42501';
  END IF;
  IF p_status NOT IN ('draft', 'in_progress', 'closed') THEN
    RAISE EXCEPTION 'Statut de fin de mission invalide' USING errcode = '22023';
  END IF;

  SELECT * INTO v_actor
  FROM public.team
  WHERE auth_user_id = auth.uid() AND coalesce(statut, 'actif') = 'actif'
  ORDER BY created_at ASC
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membre Novacab actif introuvable' USING errcode = '42501';
  END IF;

  SELECT * INTO v_mission
  FROM public.pilotage_fins_mission
  WHERE id = p_fin_mission_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fin de mission introuvable' USING errcode = 'P0002';
  END IF;
  IF NOT public.is_super_admin() AND v_actor.portefeuille_id::text IS DISTINCT FROM v_mission.portefeuille_id THEN
    RAISE EXCEPTION 'Accès au portefeuille refusé' USING errcode = '42501';
  END IF;

  v_actor_name := coalesce(
    nullif(btrim(to_jsonb(v_actor)->>'nom'), ''),
    nullif(btrim(to_jsonb(v_actor)->>'name'), ''),
    nullif(btrim(to_jsonb(v_actor)->>'email'), ''),
    auth.uid()::text
  );

  UPDATE public.pilotage_fins_mission
  SET status = p_status, updated_by = auth.uid(), updated_at = now()
  WHERE id = p_fin_mission_id;

  IF v_mission.client_id IS NOT NULL THEN
    SELECT * INTO v_client FROM public.clients WHERE id = v_mission.client_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Dossier client lié introuvable : la clôture n’a pas été appliquée' USING errcode = 'P0002';
    END IF;
    IF NOT public.is_super_admin() AND v_client.portefeuille_id::text IS DISTINCT FROM v_mission.portefeuille_id THEN
      RAISE EXCEPTION 'Le dossier client lié appartient à un autre portefeuille' USING errcode = '42501';
    END IF;

    v_data := coalesce(v_client.data, '{}'::jsonb);
    v_marker := v_data->'archiveDossier';

    IF p_status = 'closed' THEN
      IF v_marker IS NOT NULL
         AND v_marker <> 'null'::jsonb
         AND v_marker <> 'false'::jsonb
         AND coalesce(v_marker->>'finMissionId', '') <> p_fin_mission_id::text THEN
        RAISE EXCEPTION 'Ce dossier est déjà archivé par une autre opération. Vérifiez son statut avant de clôturer cette mission.' USING errcode = '23505';
      END IF;

      v_marker := jsonb_build_object(
        'date', current_date::text,
        'par', v_actor_name,
        'finMissionId', p_fin_mission_id::text,
        'previousStatus', coalesce(nullif(v_marker->>'previousStatus', ''), CASE WHEN lower(coalesce(v_data->>'statutDossier','')) IN ('archive','archivé','archivee','archivée','archived') THEN 'actif' ELSE nullif(v_data->>'statutDossier','') END, 'actif')
      );
      v_data := jsonb_set(v_data, '{archiveDossier}', v_marker, true);
      v_data := jsonb_set(v_data, '{statutDossier}', to_jsonb('archive'::text), true);
    ELSIF coalesce(v_marker->>'finMissionId', '') = p_fin_mission_id::text THEN
      v_data := v_data - 'archiveDossier';
      v_data := jsonb_set(v_data, '{statutDossier}', to_jsonb(coalesce(nullif(v_marker->>'previousStatus', ''), 'actif')), true);
    END IF;

    UPDATE public.clients SET data = v_data WHERE id = v_client.id;
  END IF;

  INSERT INTO public.pilotage_fin_mission_events(
    portefeuille_id, fin_mission_id, event_type, description, created_by
  ) VALUES (
    v_mission.portefeuille_id,
    p_fin_mission_id,
    'status_changed',
    format('Statut modifié : %s → %s%s',
      CASE v_mission.status WHEN 'draft' THEN 'Préparation' WHEN 'in_progress' THEN 'Clôture en cours' WHEN 'closed' THEN 'Clôturée' ELSE v_mission.status END,
      CASE p_status WHEN 'draft' THEN 'Préparation' WHEN 'in_progress' THEN 'Clôture en cours' WHEN 'closed' THEN 'Clôturée' ELSE p_status END,
      CASE WHEN p_status = 'closed' AND v_mission.client_id IS NOT NULL THEN ' · Dossier client archivé dans le registre' ELSE '' END
    ),
    auth.uid()
  );

  RETURN jsonb_build_object(
    'success', true,
    'status', p_status,
    'client_id', v_mission.client_id,
    'client_archived', (p_status = 'closed' AND v_mission.client_id IS NOT NULL)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.pilotage_update_fin_mission_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_update_fin_mission_status(uuid, text) TO authenticated;
NOTIFY pgrst, 'reload schema';
