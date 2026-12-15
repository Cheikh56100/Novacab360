-- Correctif de l'application des transitions de dossiers Process / Compta.
-- Distingue l'absence réelle du dossier d'un conflit d'affectation et prend en charge
-- les clés d'affectation historiques encore utilisées dans clients.data.
begin;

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
    v_old_id := coalesce(
      nullif(btrim(v_client.data->>v_key),''),
      nullif(btrim(v_client.data->>replace(v_key,'_id','Id')),''),
      case when v_key='collaborateur_id' then nullif(btrim(v_client.data->>'responsable_id'),'') end,
      case when v_key='collaborateur_id' then nullif(btrim(v_client.data->>'responsableId'),'') end
    );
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

revoke all on function public.pilotage_create_dossier_transitions(jsonb) from public,anon;
grant execute on function public.pilotage_create_dossier_transitions(jsonb) to authenticated;

create or replace function public.pilotage_dossier_transition_action(p_transition_id uuid,p_action text,p_reason text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.pilotage_dossier_transitions%rowtype; actor public.team%rowtype; v_client public.clients%rowtype; v_key text; v_name_key text; v_alias_key text; v_current_id text; v_patch jsonb;
begin
  select * into r from public.pilotage_dossier_transitions where id=p_transition_id for update;
  if r.id is null then raise exception 'Transition introuvable.'; end if;
  select * into actor from public.team t where t.auth_user_id=auth.uid() and t.portefeuille_id::text=r.portefeuille_id
    and lower(coalesce(t.statut,'actif'))='actif' limit 1;
  if actor.id is null then raise exception 'Accès réservé à un membre actif du portefeuille.'; end if;

  if p_action='acknowledge' then
    if actor.id::text<>r.new_member_id then raise exception 'Seul le collaborateur repreneur peut confirmer la passation.'; end if;
    if r.status<>'awaiting_handover' then raise exception 'Cette passation n’attend plus de confirmation.'; end if;
    update public.pilotage_dossier_transitions set acknowledged_by=auth.uid(),acknowledged_at=now(),
      status=case when is_sensitive or is_bulk or (batch_id is not null and exists(select 1 from public.pilotage_dossier_transitions b where b.batch_id=pilotage_dossier_transitions.batch_id and b.id<>pilotage_dossier_transitions.id)) then 'awaiting_validation' else 'scheduled' end
      where id=r.id returning * into r;
  elsif p_action='validate' then
    if not public.pilotage_can_manage_dossier_transfers(r.portefeuille_id) then raise exception 'Validation réservée aux profils de pilotage habilités.'; end if;
    if r.created_by=auth.uid() then raise exception 'Le demandeur ne peut pas valider sa propre transition.'; end if;
    if r.status<>'awaiting_validation' then raise exception 'Cette transition ne nécessite pas de validation ou a déjà été traitée.'; end if;
    update public.pilotage_dossier_transitions set validated_by=auth.uid(),validated_at=now(),status='scheduled' where id=r.id returning * into r;
  elsif p_action='reject' then
    if not public.pilotage_can_manage_dossier_transfers(r.portefeuille_id) then raise exception 'Refus réservé aux profils de pilotage habilités.'; end if;
    if length(trim(coalesce(p_reason,'')))<5 then raise exception 'Un motif de refus détaillé est obligatoire.'; end if;
    if r.status not in ('awaiting_handover','awaiting_validation','scheduled') then raise exception 'Cette transition ne peut plus être refusée.'; end if;
    update public.pilotage_dossier_transitions set rejected_by=auth.uid(),rejection_reason=trim(p_reason),status='rejected' where id=r.id returning * into r;
  elsif p_action='apply' then
    if not public.pilotage_can_manage_dossier_transfers(r.portefeuille_id)
      and not (not r.is_sensitive and not r.is_bulk and r.batch_id is null and r.acknowledged_by=auth.uid()) then
      raise exception 'Application réservée au repreneur pour un transfert courant ou aux profils de pilotage habilités.';
    end if;
    if r.status<>'scheduled' then raise exception 'La transition doit être validée et programmée avant application.'; end if;
    if r.effective_date>current_date then raise exception 'La date d’effet n’est pas encore atteinte.'; end if;
    v_key:=r.assignment_key;
    v_name_key:=case v_key when 'collaborateur_id' then 'collab' when 'collaborateurAssistant_id' then 'collaborateurAssistant' when 'chefMission_id' then 'chefMission' else 'directeurMission' end;
    -- Distinguer un dossier réellement absent du portefeuille d'une affectation
    -- qui a changé depuis la création de la transition. Le verrou protège le contrôle
    -- et la mise à jour contre deux applications concurrentes.
    select * into v_client from public.clients c
      where c.id::text=r.client_id and c.portefeuille_id::text=r.portefeuille_id
      for update;
    if not found then
      raise exception 'Dossier introuvable dans ce portefeuille : affectation non modifiée.';
    end if;
    v_alias_key:=replace(v_key,'_id','Id');
    v_current_id:=coalesce(
      nullif(btrim(v_client.data->>v_key),''),
      nullif(btrim(v_client.data->>v_alias_key),''),
      case when v_key='collaborateur_id' then nullif(btrim(v_client.data->>'responsable_id'),'') end,
      case when v_key='collaborateur_id' then nullif(btrim(v_client.data->>'responsableId'),'') end
    );
    if v_current_id is distinct from r.previous_member_id then
      raise exception 'L’affectation du dossier a changé depuis la création de la transition. Aucune modification appliquée : refusez cette transition puis recréez-la.';
    end if;
    v_patch:=jsonb_build_object(v_key,r.new_member_id,v_name_key,r.new_member_name);
    -- Maintenir les anciennes clés encore présentes pour les écrans historiques.
    if v_client.data ? v_alias_key then v_patch:=v_patch||jsonb_build_object(v_alias_key,r.new_member_id); end if;
    if v_key='collaborateur_id' then
      if v_client.data ? 'responsable_id' then v_patch:=v_patch||jsonb_build_object('responsable_id',r.new_member_id); end if;
      if v_client.data ? 'responsableId' then v_patch:=v_patch||jsonb_build_object('responsableId',r.new_member_id); end if;
      if v_client.data ? 'responsable' then v_patch:=v_patch||jsonb_build_object('responsable',r.new_member_name); end if;
    end if;
    update public.clients c set data=coalesce(c.data,'{}'::jsonb)||v_patch
      where c.id=v_client.id and c.portefeuille_id::text=r.portefeuille_id;
    if not found then raise exception 'Le dossier a été modifié pendant le transfert. Aucune affectation appliquée.'; end if;
    insert into public.pilotage_client_assignment_history(portefeuille_id,client_id,assignment_key,previous_member_id,previous_member_name,new_member_id,new_member_name,changed_by,changed_by_name)
    values(r.portefeuille_id,r.client_id,r.assignment_key,r.previous_member_id,r.previous_member_name,r.new_member_id,r.new_member_name,auth.uid(),actor.nom);
    update public.pilotage_dossier_transitions set applied_by=auth.uid(),applied_at=now(),status='applied' where id=r.id returning * into r;
  else raise exception 'Action de transition inconnue.';
  end if;
  return jsonb_build_object('success',true,'status',r.status,'transition_id',r.id);
end $$;

revoke all on function public.pilotage_dossier_transition_action(uuid,text,text) from public,anon;
grant execute on function public.pilotage_dossier_transition_action(uuid,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
