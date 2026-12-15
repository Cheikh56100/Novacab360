-- Novacab Process 0.6.332
-- Les administrateurs du portefeuille peuvent valider une suppression définitive,
-- au même titre qu'un expert ou un associé. Le demandeur reste exclu.
-- Normalisation des libellés de rôles (casse, espaces et tirets) côté serveur.

CREATE OR REPLACE FUNCTION public.pilotage_list_client_deletion_requests()
RETURNS SETOF jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
declare v_actor public.team%rowtype; v_roles text[];
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode='42501'; end if;
  select * into v_actor from public.team where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif' order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode='42501'; end if;
  v_roles := array(select distinct lower(regexp_replace(trim(role_name), '[ -]+', '_', 'g')) from unnest(array[v_actor.role] || coalesce(v_actor.roles,array[]::text[])) as role_values(role_name) where nullif(trim(role_name),'') is not null);
  if not (v_roles && array['expert','associe','admin','administrateur','administrator','super_admin']::text[]) then
    raise exception 'Consultation réservée aux approbateurs habilités' using errcode='42501';
  end if;
  return query select to_jsonb(r) from public.pilotage_client_deletion_requests r
    where r.status='pending' and (public.is_super_admin() or r.portefeuille_id=v_actor.portefeuille_id::text)
    order by r.requested_at asc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.pilotage_approve_client_permanent_deletion(p_request_id uuid, p_confirmation_name text, p_decision_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
declare v_actor public.team%rowtype; v_request public.pilotage_client_deletion_requests%rowtype;
        v_roles text[]; v_result jsonb; v_audit_id uuid; v_actor_name text;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode='42501'; end if;
  select * into v_actor from public.team where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif' order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode='42501'; end if;
  v_roles := array(select distinct lower(regexp_replace(trim(role_name), '[ -]+', '_', 'g')) from unnest(array[v_actor.role] || coalesce(v_actor.roles,array[]::text[])) as role_values(role_name) where nullif(trim(role_name),'') is not null);
  if not (v_roles && array['expert','associe','admin','administrateur','administrator','super_admin']::text[]) then
    raise exception 'Validation réservée aux approbateurs habilités' using errcode='42501';
  end if;
  select * into v_request from public.pilotage_client_deletion_requests where id=p_request_id for update;
  if not found or v_request.status <> 'pending' then raise exception 'Demande introuvable ou déjà traitée' using errcode='P0002'; end if;
  if v_request.requested_by=auth.uid() then raise exception 'Un demandeur ne peut pas valider sa propre demande' using errcode='42501'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id::text is distinct from v_request.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode='42501';
  end if;
  v_actor_name := coalesce(nullif(btrim(to_jsonb(v_actor)->>'nom'),''),nullif(btrim(to_jsonb(v_actor)->>'name'),''),nullif(btrim(to_jsonb(v_actor)->>'email'),''),auth.uid()::text);
  v_result := public.pilotage_delete_client_permanently_execute(v_request.client_id,p_confirmation_name);
  select id into v_audit_id from public.pilotage_client_deletion_audit
    where client_id=v_request.client_id and deleted_by=auth.uid() order by deleted_at desc limit 1;
  update public.pilotage_client_deletion_requests set status='approved',decided_by=auth.uid(),decided_by_name=v_actor_name,
    decided_at=now(),decision_note=nullif(btrim(coalesce(p_decision_note,'')),''),deletion_audit_id=v_audit_id where id=p_request_id;
  update public.pilotage_client_deletion_audit set requested_by=v_request.requested_by,
    deletion_request_id=p_request_id,approved_by=auth.uid() where id=v_audit_id;
  return v_result || jsonb_build_object('request_id',p_request_id,'requested_by',v_request.requested_by,'approved_by',auth.uid());
end;
$function$;
