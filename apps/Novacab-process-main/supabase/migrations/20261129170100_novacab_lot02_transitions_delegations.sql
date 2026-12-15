-- NOVACAB — LOT 2 : transitions, délégations nominatives et historique atomique
-- Les créations passent par une RPC. Les rôles applicatifs n'écrivent plus directement
-- les transitions, l'historique d'affectation ou les événements.
BEGIN;

CREATE TABLE IF NOT EXISTS public.pilotage_dossier_transfer_delegations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portefeuille_id text NOT NULL,
  delegator_user_id uuid NOT NULL REFERENCES auth.users(id),
  delegate_member_id text NOT NULL,
  valid_from date NOT NULL,
  valid_until date NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) >= 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id),
  CHECK (valid_until >= valid_from),
  CHECK ((revoked_at IS NULL AND revoked_by IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS pilotage_dossier_transfer_delegations_lookup_idx
  ON public.pilotage_dossier_transfer_delegations(portefeuille_id,delegate_member_id,valid_from,valid_until)
  WHERE revoked_at IS NULL;
ALTER TABLE public.pilotage_dossier_transfer_delegations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilotage_dossier_transfer_delegations FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilotage_dossier_transfer_delegations TO service_role;

-- CDM = chef_mission / chef_de_mission. Expert et directeur de mission ne sont
-- habilités que s'ils disposent d'une délégation nominative active.
CREATE OR REPLACE FUNCTION public.pilotage_can_manage_dossier_transfers(p_portefeuille_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid()
      AND t.portefeuille_id::text=p_portefeuille_id
      AND lower(coalesce(t.statut,'actif'))='actif'
      AND (
        lower(regexp_replace(trim(coalesce(t.role::text,'')),'[ -]+','_','g')) IN ('admin','super_admin','chef_mission','chef_de_mission')
        OR EXISTS (
          SELECT 1 FROM unnest(coalesce(t.roles,ARRAY[]::text[])) AS r(role_name)
          WHERE lower(regexp_replace(trim(r.role_name),'[ -]+','_','g')) IN ('admin','super_admin','chef_mission','chef_de_mission')
        )
        OR EXISTS (
          SELECT 1
          FROM public.pilotage_dossier_transfer_delegations d
          JOIN public.team delegator ON delegator.auth_user_id=d.delegator_user_id
            AND delegator.portefeuille_id::text=d.portefeuille_id
            AND lower(coalesce(delegator.statut,'actif'))='actif'
          WHERE d.portefeuille_id=p_portefeuille_id
            AND d.delegate_member_id=t.id::text
            AND d.revoked_at IS NULL
            AND current_date BETWEEN d.valid_from AND d.valid_until
            AND (
              lower(regexp_replace(trim(coalesce(delegator.role,'')),'[ -]+','_','g')) IN ('admin','super_admin','chef_mission','chef_de_mission')
              OR EXISTS (SELECT 1 FROM unnest(coalesce(delegator.roles,ARRAY[]::text[])) AS dr(role_name)
                WHERE lower(regexp_replace(trim(dr.role_name),'[ -]+','_','g')) IN ('admin','super_admin','chef_mission','chef_de_mission'))
            )
        )
      )
  );
$function$;
REVOKE ALL ON FUNCTION public.pilotage_can_manage_dossier_transfers(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_can_manage_dossier_transfers(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pilotage_manage_dossier_transfer_delegation(
  p_action text,
  p_delegate_member_id text DEFAULT NULL,
  p_valid_from date DEFAULT NULL,
  p_valid_until date DEFAULT NULL,
  p_reason text DEFAULT NULL,
  p_delegation_id uuid DEFAULT NULL,
  p_portefeuille_id text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_actor public.team%ROWTYPE; v_target public.team%ROWTYPE; v_portfolio text; v_id uuid;
  v_actor_roles text[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  SELECT * INTO v_actor FROM public.team t WHERE t.auth_user_id=auth.uid()
    AND lower(coalesce(t.statut,'actif'))='actif'
    AND (p_portefeuille_id IS NULL OR t.portefeuille_id::text=p_portefeuille_id)
    ORDER BY t.created_at LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre actif introuvable.' USING errcode='42501'; END IF;
  v_portfolio := v_actor.portefeuille_id::text;
  SELECT ARRAY[lower(regexp_replace(trim(coalesce(v_actor.role,'')),'[ -]+','_','g'))] ||
    coalesce(array_agg(lower(regexp_replace(trim(role_row.role_name),'[ -]+','_','g'))),ARRAY[]::text[])
    INTO v_actor_roles FROM unnest(coalesce(v_actor.roles,ARRAY[]::text[])) AS role_row(role_name);
  IF NOT (v_actor_roles && ARRAY['admin','super_admin','chef_mission','chef_de_mission']::text[]) THEN
    RAISE EXCEPTION 'Seuls un administrateur ou un CDM peuvent gérer une délégation.' USING errcode='42501';
  END IF;

  IF p_action='create' THEN
    IF p_valid_from IS NULL OR p_valid_until IS NULL OR p_valid_until<p_valid_from
       OR length(btrim(coalesce(p_reason,'')))<5 THEN
      RAISE EXCEPTION 'Période et motif de délégation obligatoires.' USING errcode='22023';
    END IF;
    SELECT * INTO v_target FROM public.team t WHERE t.id::text=p_delegate_member_id
      AND t.portefeuille_id::text=v_portfolio AND lower(coalesce(t.statut,'actif'))='actif';
    IF NOT FOUND THEN RAISE EXCEPTION 'Le délégataire doit être un membre actif du même portefeuille.' USING errcode='42501'; END IF;
    IF v_target.auth_user_id IS NULL OR v_target.auth_user_id=auth.uid() THEN
      RAISE EXCEPTION 'Délégation nominative vers un autre utilisateur Auth obligatoire.' USING errcode='22023';
    END IF;
    INSERT INTO public.pilotage_dossier_transfer_delegations(
      portefeuille_id,delegator_user_id,delegate_member_id,valid_from,valid_until,reason
    ) VALUES(v_portfolio,auth.uid(),v_target.id::text,p_valid_from,p_valid_until,btrim(p_reason))
    RETURNING id INTO v_id;
    RETURN v_id;
  ELSIF p_action='revoke' THEN
    UPDATE public.pilotage_dossier_transfer_delegations d
    SET revoked_at=now(),revoked_by=auth.uid()
    WHERE d.id=p_delegation_id AND d.portefeuille_id=v_portfolio AND d.revoked_at IS NULL
      AND (d.delegator_user_id=auth.uid() OR 'admin'=ANY(v_actor_roles) OR 'super_admin'=ANY(v_actor_roles));
    IF NOT FOUND THEN RAISE EXCEPTION 'Délégation introuvable ou révocation non autorisée.' USING errcode='42501'; END IF;
    RETURN p_delegation_id;
  ELSE
    RAISE EXCEPTION 'Action de délégation inconnue.' USING errcode='22023';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_manage_dossier_transfer_delegation(text,text,date,date,text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_manage_dossier_transfer_delegation(text,text,date,date,text,uuid,text) TO authenticated;


CREATE OR REPLACE FUNCTION public.pilotage_list_dossier_transfer_delegations(p_portefeuille_id text)
RETURNS TABLE(id uuid,delegate_member_id text,delegate_name text,valid_from date,valid_until date,reason text,created_at timestamptz,revoked_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_actor public.team%ROWTYPE; v_roles text[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  SELECT * INTO v_actor FROM public.team t WHERE t.auth_user_id=auth.uid()
    AND t.portefeuille_id::text=p_portefeuille_id AND lower(coalesce(t.statut,'actif'))='actif' LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre actif du portefeuille introuvable.' USING errcode='42501'; END IF;
  SELECT ARRAY[lower(regexp_replace(trim(coalesce(v_actor.role,'')),'[ -]+','_','g'))] ||
    coalesce(array_agg(lower(regexp_replace(trim(role_row.role_name),'[ -]+','_','g'))),ARRAY[]::text[])
    INTO v_roles FROM unnest(coalesce(v_actor.roles,ARRAY[]::text[])) AS role_row(role_name);
  IF NOT (v_roles && ARRAY['admin','super_admin','chef_mission','chef_de_mission']::text[]) THEN
    RAISE EXCEPTION 'Consultation réservée à un administrateur ou un CDM.' USING errcode='42501';
  END IF;
  RETURN QUERY SELECT d.id,d.delegate_member_id,coalesce(t.nom,t.email,d.delegate_member_id),
    d.valid_from,d.valid_until,d.reason,d.created_at,d.revoked_at
  FROM public.pilotage_dossier_transfer_delegations d
  LEFT JOIN public.team t ON t.id::text=d.delegate_member_id AND t.portefeuille_id::text=d.portefeuille_id
  WHERE d.portefeuille_id=p_portefeuille_id ORDER BY d.created_at DESC;
END;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_list_dossier_transfer_delegations(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_list_dossier_transfer_delegations(text) TO authenticated;

-- État initial imposé côté serveur : aucun champ de validation ne peut être prérempli.
CREATE OR REPLACE FUNCTION public.pilotage_guard_dossier_transition_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Création de transition réservée à une RPC authentifiée.' USING errcode='42501'; END IF;
  NEW.created_by := auth.uid();
  NEW.created_at := now();
  NEW.status := 'awaiting_handover';
  NEW.is_sensitive := NEW.assignment_key IN ('chefMission_id','directeurMission_id');
  NEW.is_bulk := NEW.batch_id IS NOT NULL;
  NEW.acknowledged_by := NULL; NEW.acknowledged_at := NULL;
  NEW.validated_by := NULL; NEW.validated_at := NULL;
  NEW.rejected_by := NULL; NEW.rejection_reason := NULL;
  NEW.applied_by := NULL; NEW.applied_at := NULL;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_guard_dossier_transition_insert() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pilotage_guard_dossier_transition_insert ON public.pilotage_dossier_transitions;
CREATE TRIGGER pilotage_guard_dossier_transition_insert
BEFORE INSERT ON public.pilotage_dossier_transitions
FOR EACH ROW EXECUTE FUNCTION public.pilotage_guard_dossier_transition_insert();

-- RPC unique de création, y compris les transferts en masse.
-- p_items = [{client_id,assignment_key,new_member_id,effective_date,reason,handover}, ...]
CREATE OR REPLACE FUNCTION public.pilotage_create_dossier_transitions(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_actor public.team%ROWTYPE; v_client public.clients%ROWTYPE; v_new public.team%ROWTYPE; v_old public.team%ROWTYPE;
  v_item jsonb; v_count integer; v_batch uuid; v_ids jsonb := '[]'::jsonb;
  v_key text; v_name_key text; v_old_id text; v_new_id text; v_effective date; v_reason text; v_handover jsonb;
  v_client_name text; v_new_name text; v_old_name text; v_id uuid; v_portfolio text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'La liste des transitions doit être un tableau.' USING errcode='22023'; END IF;
  v_count := jsonb_array_length(p_items);
  IF v_count<1 OR v_count>100 THEN RAISE EXCEPTION 'Un lot doit contenir entre 1 et 100 dossiers.' USING errcode='22023'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_items) e
    GROUP BY e.value->>'client_id',e.value->>'assignment_key' HAVING count(*)>1) THEN
    RAISE EXCEPTION 'Un même dossier et un même rôle ne peuvent apparaître deux fois dans un lot.' USING errcode='22023';
  END IF;
  SELECT * INTO v_actor FROM public.team t WHERE t.auth_user_id=auth.uid()
    AND lower(coalesce(t.statut,'actif'))='actif' ORDER BY t.created_at LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membre actif Novacab introuvable.' USING errcode='42501'; END IF;
  v_portfolio := v_actor.portefeuille_id::text;
  IF v_count>1 THEN
    IF NOT public.pilotage_can_manage_dossier_transfers(v_portfolio) THEN
      RAISE EXCEPTION 'Les transferts en masse doivent être initiés par un CDM, un administrateur ou un délégataire actif.' USING errcode='42501';
    END IF;
    v_batch := gen_random_uuid();
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_key := v_item->>'assignment_key';
    v_new_id := nullif(btrim(v_item->>'new_member_id'),'');
    v_effective := nullif(v_item->>'effective_date','')::date;
    v_reason := btrim(coalesce(v_item->>'reason',''));
    v_handover := coalesce(v_item->'handover','{}'::jsonb);
    IF v_key NOT IN ('collaborateur_id','collaborateurAssistant_id','chefMission_id','directeurMission_id')
       OR v_new_id IS NULL OR v_effective IS NULL OR v_effective<current_date
       OR length(v_reason)=0
       OR length(btrim(coalesce(v_handover->>'work_in_progress','')))=0
       OR length(btrim(coalesce(v_handover->>'pending_items','')))=0 THEN
      RAISE EXCEPTION 'Données de transition invalides : affectation, nouveau responsable, date, motif et passation sont obligatoires.' USING errcode='22023';
    END IF;
    SELECT * INTO v_client FROM public.clients c
      WHERE c.id::text=v_item->>'client_id' AND c.portefeuille_id::text=v_portfolio FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Dossier client absent du portefeuille.' USING errcode='42501'; END IF;
    v_old_id := nullif(coalesce(v_client.data->>v_key,v_client.data->>replace(v_key,'_id','Id')),'');
    IF v_old_id=v_new_id THEN RAISE EXCEPTION 'Le nouveau responsable est déjà affecté.' USING errcode='22023'; END IF;
    v_name_key := CASE v_key WHEN 'collaborateur_id' THEN 'collab' WHEN 'collaborateurAssistant_id' THEN 'collaborateurAssistant' WHEN 'chefMission_id' THEN 'chefMission' ELSE 'directeurMission' END;
    IF v_old_id IS NOT NULL THEN
      SELECT * INTO v_old FROM public.team t WHERE t.id::text=v_old_id
        AND t.portefeuille_id::text=v_portfolio;
      IF NOT FOUND THEN RAISE EXCEPTION 'L''ancienne affectation ne correspond à aucun membre du portefeuille.' USING errcode='23503'; END IF;
      v_old_name := coalesce(nullif(btrim(v_old.nom),''),v_old.email,v_old.id::text);
    ELSE
      -- Préserver le libellé historique lorsqu'un dossier n'a pas encore d'identifiant d'affectation.
      v_old_name := nullif(btrim(v_client.data->>v_name_key),'');
    END IF;
    SELECT * INTO v_new FROM public.team t WHERE t.id::text=v_new_id
      AND t.portefeuille_id::text=v_portfolio AND lower(coalesce(t.statut,'actif'))='actif';
    IF NOT FOUND THEN RAISE EXCEPTION 'Le nouveau responsable doit être actif dans le même portefeuille.' USING errcode='42501'; END IF;
    IF (v_old_id IS NULL OR v_actor.id::text<>v_old_id)
       AND NOT public.pilotage_can_manage_dossier_transfers(v_portfolio) THEN
      RAISE EXCEPTION 'Seul le responsable actuel, un CDM, un administrateur ou un délégataire peut demander ce transfert.' USING errcode='42501';
    END IF;
    v_client_name := coalesce(nullif(btrim(v_client.data->>'nom'),''),nullif(btrim(v_client.data->>'raisonSociale'),''),v_client.id::text);
    v_new_name := coalesce(nullif(btrim(v_new.nom),''),v_new.email,v_new.id::text);
    INSERT INTO public.pilotage_dossier_transitions(
      portefeuille_id,client_id,client_name,assignment_key,previous_member_id,previous_member_name,
      new_member_id,new_member_name,effective_date,reason,handover,is_sensitive,is_bulk,batch_id,
      status,created_by,created_by_name
    ) VALUES (
      v_portfolio,v_client.id::text,v_client_name,v_key,v_old_id,v_old_name,
      v_new_id,v_new_name,v_effective,v_reason,v_handover,
      v_key IN ('chefMission_id','directeurMission_id'),v_count>1,v_batch,
      'awaiting_handover',auth.uid(),coalesce(v_actor.nom,v_actor.email)
    ) RETURNING id INTO v_id;
    v_ids := v_ids || jsonb_build_array(v_id);
  END LOOP;
  RETURN jsonb_build_object('success',true,'batch_id',v_batch,'count',v_count,'transition_ids',v_ids);
END;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_create_dossier_transitions(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_create_dossier_transitions(jsonb) TO authenticated;

-- Journal d'événements : trigger privilégié, search_path durci.
CREATE OR REPLACE FUNCTION public.pilotage_transition_log_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_desc text; v_actor uuid;
BEGIN
  v_actor := coalesce(NEW.applied_by,NEW.rejected_by,NEW.validated_by,NEW.acknowledged_by,NEW.created_by);
  v_desc := CASE NEW.status
    WHEN 'awaiting_handover' THEN 'Demande de transition créée — passation attendue'
    WHEN 'awaiting_validation' THEN 'Passation prise en compte — validation requise'
    WHEN 'scheduled' THEN 'Transition validée et programmée'
    WHEN 'rejected' THEN 'Transition refusée'
    WHEN 'applied' THEN 'Nouvelle affectation appliquée'
    ELSE 'État de transition modifié' END;
  INSERT INTO public.pilotage_dossier_transition_events(
    portefeuille_id,transition_id,event_type,description,actor_id,actor_name
  ) VALUES (
    NEW.portefeuille_id,NEW.id,CASE WHEN TG_OP='INSERT' THEN 'created' ELSE NEW.status END,
    v_desc,v_actor,
    (SELECT t.nom FROM public.team t WHERE t.auth_user_id=v_actor
      AND t.portefeuille_id::text=NEW.portefeuille_id LIMIT 1)
  );
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_transition_log_event() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pilotage_transition_log_event ON public.pilotage_dossier_transitions;
CREATE TRIGGER pilotage_transition_log_event
AFTER INSERT OR UPDATE OF status ON public.pilotage_dossier_transitions
FOR EACH ROW EXECUTE FUNCTION public.pilotage_transition_log_event();

-- L'ancienne RPC de changement direct ne doit plus contourner la passation.
REVOKE ALL ON FUNCTION public.pilotage_set_client_assignment(text,text,text,text) FROM PUBLIC, anon, authenticated;

-- Historique immuable : seul le chemin SECURITY DEFINER de la transition écrit.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.pilotage_client_assignment_history FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.pilotage_dossier_transition_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pilotage_client_assignment_history TO authenticated;
GRANT SELECT ON public.pilotage_dossier_transition_events TO authenticated;

-- Retirer la création directe ; seules les lectures restent exposées.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.pilotage_dossier_transitions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pilotage_dossier_transitions TO authenticated;

DROP POLICY IF EXISTS pilotage_dossier_transitions_create ON public.pilotage_dossier_transitions;
DROP POLICY IF EXISTS pilotage_dossier_transitions_read ON public.pilotage_dossier_transitions;
CREATE POLICY pilotage_dossier_transitions_read ON public.pilotage_dossier_transitions
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.team t WHERE t.auth_user_id=auth.uid()
    AND t.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id
    AND lower(coalesce(t.statut,'actif'))='actif'
    AND (public.pilotage_can_manage_dossier_transfers(pilotage_dossier_transitions.portefeuille_id)
      OR t.id::text IN (coalesce(pilotage_dossier_transitions.previous_member_id,''),pilotage_dossier_transitions.new_member_id)
      OR t.auth_user_id=pilotage_dossier_transitions.created_by))
  AND EXISTS (SELECT 1 FROM public.clients c WHERE c.id::text=pilotage_dossier_transitions.client_id
    AND c.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id)
);

-- Action transactionnelle conservée, avec l'autorité CDM/admin/délégation et les contrôles d'état.
CREATE OR REPLACE FUNCTION public.pilotage_dossier_transition_action(
  p_transition_id uuid,p_action text,p_reason text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE r public.pilotage_dossier_transitions%ROWTYPE; actor public.team%ROWTYPE; v_key text; v_name_key text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  SELECT * INTO r FROM public.pilotage_dossier_transitions WHERE id=p_transition_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transition introuvable.' USING errcode='P0002'; END IF;
  SELECT * INTO actor FROM public.team t WHERE t.auth_user_id=auth.uid()
    AND t.portefeuille_id::text=r.portefeuille_id AND lower(coalesce(t.statut,'actif'))='actif' LIMIT 1;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'Accès réservé à un membre actif du portefeuille.' USING errcode='42501'; END IF;

  IF p_action='acknowledge' THEN
    IF actor.id::text<>r.new_member_id THEN RAISE EXCEPTION 'Seul le collaborateur repreneur peut confirmer la passation.' USING errcode='42501'; END IF;
    IF r.status<>'awaiting_handover' THEN RAISE EXCEPTION 'Cette passation n’attend plus de confirmation.' USING errcode='22023'; END IF;
    UPDATE public.pilotage_dossier_transitions SET acknowledged_by=auth.uid(),acknowledged_at=now(),
      status=CASE WHEN is_sensitive OR is_bulk OR batch_id IS NOT NULL THEN 'awaiting_validation' ELSE 'scheduled' END
    WHERE id=r.id RETURNING * INTO r;
  ELSIF p_action='validate' THEN
    IF NOT public.pilotage_can_manage_dossier_transfers(r.portefeuille_id) THEN RAISE EXCEPTION 'Validation réservée au CDM, à l’administrateur ou à son délégataire.' USING errcode='42501'; END IF;
    IF r.created_by=auth.uid() THEN RAISE EXCEPTION 'Le demandeur ne peut pas valider sa propre transition.' USING errcode='42501'; END IF;
    IF r.status<>'awaiting_validation' OR r.acknowledged_by IS NULL THEN RAISE EXCEPTION 'La passation doit être confirmée avant validation.' USING errcode='22023'; END IF;
    UPDATE public.pilotage_dossier_transitions SET validated_by=auth.uid(),validated_at=now(),status='scheduled'
    WHERE id=r.id RETURNING * INTO r;
  ELSIF p_action='reject' THEN
    IF NOT public.pilotage_can_manage_dossier_transfers(r.portefeuille_id) THEN RAISE EXCEPTION 'Refus réservé au CDM, à l’administrateur ou à son délégataire.' USING errcode='42501'; END IF;
    IF length(btrim(coalesce(p_reason,'')))<5 THEN RAISE EXCEPTION 'Un motif de refus détaillé est obligatoire.' USING errcode='22023'; END IF;
    IF r.status NOT IN ('awaiting_handover','awaiting_validation','scheduled') THEN RAISE EXCEPTION 'Cette transition ne peut plus être refusée.' USING errcode='22023'; END IF;
    UPDATE public.pilotage_dossier_transitions SET rejected_by=auth.uid(),rejection_reason=btrim(p_reason),status='rejected'
    WHERE id=r.id RETURNING * INTO r;
  ELSIF p_action='apply' THEN
    IF NOT public.pilotage_can_manage_dossier_transfers(r.portefeuille_id)
       AND NOT (NOT r.is_sensitive AND NOT r.is_bulk AND r.batch_id IS NULL AND r.acknowledged_by=auth.uid()) THEN
      RAISE EXCEPTION 'Application réservée au repreneur pour un transfert courant ou au CDM/admin/délégataire.' USING errcode='42501';
    END IF;
    IF r.status<>'scheduled' THEN RAISE EXCEPTION 'La transition doit être validée et programmée avant application.' USING errcode='22023'; END IF;
    IF (r.is_sensitive OR r.is_bulk OR r.batch_id IS NOT NULL) AND r.validated_by IS NULL THEN
      RAISE EXCEPTION 'Validation distincte obligatoire avant application.' USING errcode='42501';
    END IF;
    IF r.effective_date>current_date THEN RAISE EXCEPTION 'La date d’effet n’est pas encore atteinte.' USING errcode='22023'; END IF;
    v_key:=r.assignment_key;
    v_name_key:=CASE v_key WHEN 'collaborateur_id' THEN 'collab' WHEN 'collaborateurAssistant_id' THEN 'collaborateurAssistant' WHEN 'chefMission_id' THEN 'chefMission' ELSE 'directeurMission' END;
    UPDATE public.clients c SET data=coalesce(c.data,'{}'::jsonb)||jsonb_build_object(v_key,r.new_member_id,v_name_key,r.new_member_name)
    WHERE c.id::text=r.client_id AND c.portefeuille_id::text=r.portefeuille_id
      AND nullif(coalesce(c.data->>v_key,c.data->>replace(v_key,'_id','Id')),'') IS NOT DISTINCT FROM r.previous_member_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Dossier introuvable ou ancienne affectation modifiée : aucune affectation appliquée.' USING errcode='40001'; END IF;
    INSERT INTO public.pilotage_client_assignment_history(
      portefeuille_id,client_id,assignment_key,previous_member_id,previous_member_name,
      new_member_id,new_member_name,changed_by,changed_by_name
    ) VALUES(r.portefeuille_id,r.client_id,r.assignment_key,r.previous_member_id,r.previous_member_name,
      r.new_member_id,r.new_member_name,auth.uid(),actor.nom);
    UPDATE public.pilotage_dossier_transitions SET applied_by=auth.uid(),applied_at=now(),status='applied'
    WHERE id=r.id RETURNING * INTO r;
  ELSE
    RAISE EXCEPTION 'Action de transition inconnue.' USING errcode='22023';
  END IF;
  RETURN jsonb_build_object('success',true,'status',r.status,'transition_id',r.id);
END;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_dossier_transition_action(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_dossier_transition_action(uuid,text,text) TO authenticated;

-- Contrôle final : aucun rôle applicatif ne doit pouvoir insérer directement.
DO $$ BEGIN
  IF has_table_privilege('authenticated','public.pilotage_dossier_transitions','INSERT') THEN
    RAISE EXCEPTION 'authenticated conserve INSERT direct sur pilotage_dossier_transitions';
  END IF;
  IF has_table_privilege('authenticated','public.pilotage_client_assignment_history','INSERT') THEN
    RAISE EXCEPTION 'authenticated conserve INSERT direct sur pilotage_client_assignment_history';
  END IF;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
