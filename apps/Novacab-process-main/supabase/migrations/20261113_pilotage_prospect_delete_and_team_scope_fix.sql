-- Novacab Process 0.6.67
-- Suppression sécurisée des prospects non convertis + correction de la référence id ambiguë
-- N'efface jamais un dossier de public.clients.

begin;

-- RETURNS TABLE(id, ...) crée une variable de sortie nommée id.
-- Il faut donc qualifier lp.id pour éviter "column reference id is ambiguous".
create or replace function public.pilotage_list_opening_team(p_prospect_id uuid)
returns table(id text, nom text, role text, roles text[])
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor public.team%rowtype;
  v_portefeuille text;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  select t.* into v_actor
    from public.team t
   where t.auth_user_id = auth.uid()
     and coalesce(t.statut, 'actif') = 'actif'
   order by t.created_at asc
   limit 1;
  if not found then
    raise exception 'Membre Novacab actif introuvable' using errcode = '42501';
  end if;

  select lp.portefeuille_id into v_portefeuille
    from public.ldm_prospects lp
   where lp.id = p_prospect_id;
  if not found then
    raise exception 'Prospect introuvable' using errcode = 'P0002';
  end if;

  if not public.is_super_admin()
     and v_actor.portefeuille_id is distinct from v_portefeuille then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;

  return query
    select t.id::text, t.nom, t.role, coalesce(t.roles, array[]::text[])
      from public.team t
     where t.portefeuille_id = v_portefeuille
       and coalesce(t.statut, 'actif') = 'actif'
     order by t.nom;
end;
$$;

revoke all on function public.pilotage_list_opening_team(uuid) from public, anon;
grant execute on function public.pilotage_list_opening_team(uuid) to authenticated;

-- Le créateur peut supprimer son prospect ; les approbateurs configurés et le
-- super-administrateur peuvent également le faire. Les demandes en attente et
-- les prospects déjà convertis sont protégés.
create or replace function public.pilotage_delete_prospect(p_prospect_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor public.team%rowtype;
  v_prospect public.ldm_prospects%rowtype;
  v_allowed text[];
  v_roles text[];
  v_is_super boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  select t.* into v_actor
    from public.team t
   where t.auth_user_id = auth.uid()
     and coalesce(t.statut, 'actif') = 'actif'
   order by t.created_at asc
   limit 1;
  if not found then
    raise exception 'Membre Novacab actif introuvable' using errcode = '42501';
  end if;

  select lp.* into v_prospect
    from public.ldm_prospects lp
   where lp.id = p_prospect_id
   for update;
  if not found then
    raise exception 'Prospect introuvable' using errcode = 'P0002';
  end if;

  v_is_super := public.is_super_admin();
  if not v_is_super
     and v_actor.portefeuille_id is distinct from v_prospect.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;

  if v_prospect.converted_client_id is not null or v_prospect.opening_status = 'created' then
    raise exception 'Suppression impossible : ce prospect est déjà lié à un dossier Novacab';
  end if;
  if v_prospect.opening_status = 'pending' then
    raise exception 'Suppression impossible : une demande d’ouverture est en attente de décision';
  end if;

  select coalesce(s.approver_roles, array['expert','associe','admin','super_admin']::text[])
    into v_allowed
    from public.ldm_settings s
   where s.portefeuille_id = v_prospect.portefeuille_id;
  if v_allowed is null then
    v_allowed := array['expert','associe','admin','super_admin']::text[];
  end if;
  v_roles := array_remove(array[v_actor.role] || coalesce(v_actor.roles, array[]::text[]), null);

  if not v_is_super
     and v_prospect.created_by_user_id is distinct from auth.uid()
     and not (v_roles && v_allowed) then
    raise exception 'Vous ne pouvez supprimer que vos propres prospects, sauf habilitation d’approbateur'
      using errcode = '42501';
  end if;

  delete from public.ldm_prospects lp where lp.id = p_prospect_id;
  return jsonb_build_object('status', 'deleted', 'prospect_id', p_prospect_id);
end;
$$;

revoke all on function public.pilotage_delete_prospect(uuid) from public, anon;
grant execute on function public.pilotage_delete_prospect(uuid) to authenticated;

commit;
