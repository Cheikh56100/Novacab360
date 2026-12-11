-- Novacab Process — suppression définitive soumise à une validation à quatre yeux.
-- L'ancienne RPC immédiate est déplacée en fonction interne et ne reste plus exposée aux clients.

ALTER FUNCTION public.pilotage_delete_client_permanently(text, text)
  RENAME TO pilotage_delete_client_permanently_execute;
REVOKE ALL ON FUNCTION public.pilotage_delete_client_permanently_execute(text, text) FROM PUBLIC, anon, authenticated;

ALTER TABLE public.pilotage_client_deletion_audit
  ADD COLUMN IF NOT EXISTS requested_by uuid,
  ADD COLUMN IF NOT EXISTS deletion_request_id uuid,
  ADD COLUMN IF NOT EXISTS approved_by uuid;

CREATE TABLE IF NOT EXISTS public.pilotage_client_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL,
  client_name text NOT NULL,
  portefeuille_id text NOT NULL,
  requested_by uuid NOT NULL,
  requested_by_name text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  reason text NOT NULL CHECK (length(btrim(reason)) >= 10),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  decided_by uuid,
  decided_by_name text,
  decided_at timestamptz,
  decision_note text,
  deletion_audit_id uuid,
  CONSTRAINT pilotage_client_deletion_requests_decision_check
    CHECK ((status = 'pending' AND decided_by IS NULL AND decided_at IS NULL)
        OR (status <> 'pending' AND decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS pilotage_client_deletion_requests_pending_idx
  ON public.pilotage_client_deletion_requests(portefeuille_id, requested_at DESC)
  WHERE status = 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS pilotage_client_deletion_requests_one_pending_per_client
  ON public.pilotage_client_deletion_requests(client_id) WHERE status = 'pending';
ALTER TABLE public.pilotage_client_deletion_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilotage_client_deletion_requests FROM PUBLIC, anon, authenticated;

-- Toute personne active du portefeuille peut demander ; la suppression réelle reste réservée à un autre approbateur.
CREATE OR REPLACE FUNCTION public.pilotage_request_client_permanent_deletion(p_client_id text, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
declare v_actor public.team%rowtype; v_client public.clients%rowtype; v_name text; v_request_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode='42501'; end if;
  if length(btrim(coalesce(p_reason,''))) < 10 then raise exception 'Le motif doit comporter au moins 10 caractères' using errcode='22023'; end if;
  select * into v_actor from public.team where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif' order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode='42501'; end if;
  select * into v_client from public.clients where id=p_client_id;
  if not found then raise exception 'Dossier Novacab introuvable' using errcode='P0002'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_client.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode='42501';
  end if;
  v_name := coalesce(nullif(btrim(v_client.data->>'nom'),''),nullif(btrim(v_client.data->>'raisonSociale'),''),p_client_id);
  if exists(select 1 from public.pilotage_client_deletion_requests where client_id=p_client_id and status='pending') then
    raise exception 'Une demande de suppression est déjà en attente pour ce dossier' using errcode='23505';
  end if;
  insert into public.pilotage_client_deletion_requests(client_id,client_name,portefeuille_id,requested_by,requested_by_name,reason)
  values(p_client_id,v_name,v_client.portefeuille_id::text,auth.uid(),coalesce(nullif(btrim(to_jsonb(v_actor)->>'nom'),''),nullif(btrim(to_jsonb(v_actor)->>'name'),''),nullif(btrim(to_jsonb(v_actor)->>'email'),''),auth.uid()::text),btrim(p_reason))
  returning id into v_request_id;
  return jsonb_build_object('status','pending','request_id',v_request_id,'client_id',p_client_id,'client_name',v_name);
end;
$function$;

-- Liste uniquement les demandes du portefeuille de l'approbateur. Pas d'accès direct à la table.
CREATE OR REPLACE FUNCTION public.pilotage_list_client_deletion_requests()
RETURNS SETOF jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
declare v_actor public.team%rowtype; v_roles text[];
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode='42501'; end if;
  select * into v_actor from public.team where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif' order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode='42501'; end if;
  v_roles := array_remove(array[v_actor.role] || coalesce(v_actor.roles,array[]::text[]),null);
  if not (v_roles && array['expert','associe','admin','super_admin']::text[]) then
    raise exception 'Consultation réservée aux approbateurs habilités' using errcode='42501';
  end if;
  return query select to_jsonb(r) from public.pilotage_client_deletion_requests r
    where r.status='pending' and (public.is_super_admin() or r.portefeuille_id=v_actor.portefeuille_id::text)
    order by r.requested_at asc;
end;
$function$;

-- Validation : l'approbateur doit être différent du demandeur. La fonction interne conserve
-- tous les contrôles historiques (portefeuille, nom exact, dépendances, archivage transactionnel).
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
  v_roles := array_remove(array[v_actor.role] || coalesce(v_actor.roles,array[]::text[]),null);
  if not (v_roles && array['expert','associe','admin','super_admin']::text[]) then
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

REVOKE ALL ON FUNCTION public.pilotage_request_client_permanent_deletion(text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.pilotage_list_client_deletion_requests() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.pilotage_approve_client_permanent_deletion(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pilotage_request_client_permanent_deletion(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_list_client_deletion_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.pilotage_approve_client_permanent_deletion(uuid,text,text) TO authenticated;
-- L'ancienne signature publique devient une demande uniquement : elle ne peut plus supprimer immédiatement.
CREATE OR REPLACE FUNCTION public.pilotage_delete_client_permanently(p_client_id text, p_confirmation_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public','auth'
AS $function$
begin
  raise exception 'La suppression définitive exige une demande motivée puis une validation par un second utilisateur. Utilisez le circuit à quatre yeux.' using errcode='42501';
end;
$function$;
REVOKE ALL ON FUNCTION public.pilotage_delete_client_permanently(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pilotage_delete_client_permanently(text,text) TO authenticated;
NOTIFY pgrst,'reload schema';
