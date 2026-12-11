-- Correction définitive de la référence id ambiguë dans la liste des collaborateurs
-- appelés lors de l'ouverture d'un prospect. La fonction conserve le contrôle du portefeuille.
begin;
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
notify pgrst, 'reload schema';
commit;
