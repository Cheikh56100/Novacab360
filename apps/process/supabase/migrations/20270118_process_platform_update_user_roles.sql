-- NOVACAB PROCESS 0.6.241 — Modification des rôles depuis l'espace propriétaire
-- Migration additive : aucune policy RLS métier n'est modifiée.
-- À examiner puis exécuter manuellement par le propriétaire du projet.

create or replace function public.enforce_team_role_permissions()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'auth'
as $function$
declare
  actor_role text;
  sync_mode boolean := coalesce(current_setting('novacab.auth_team_sync', true), '') = 'on';
  roles_backfill boolean := coalesce(current_setting('novacab.roles_backfill', true), '') = 'on';
  platform_roles_update boolean := coalesce(current_setting('novacab.platform_roles_update', true), '') = 'on';
begin
  -- Migration contrôlée : uniquement le remplissage de roles à partir de role.
  if roles_backfill
     and TG_OP = 'UPDATE'
     and NEW.id is not distinct from OLD.id
     and NEW.auth_user_id is not distinct from OLD.auth_user_id
     and NEW.nom is not distinct from OLD.nom
     and NEW.email is not distinct from OLD.email
     and NEW.telephone is not distinct from OLD.telephone
     and NEW.adresse is not distinct from OLD.adresse
     and NEW.code_postal is not distinct from OLD.code_postal
     and NEW.ville is not distinct from OLD.ville
     and NEW.cabinet_nom is not distinct from OLD.cabinet_nom
     and NEW.role is not distinct from OLD.role
     and NEW.statut is not distinct from OLD.statut
     and NEW.portefeuille_id is not distinct from OLD.portefeuille_id
     and NEW.manager_team_id is not distinct from OLD.manager_team_id
     and NEW.color is not distinct from OLD.color
     and NEW.roles is distinct from OLD.roles
  then
    return new;
  end if;

  if sync_mode
     and NEW.auth_user_id = auth.uid()
     and NEW.role = 'collaborateur'
     and (TG_OP = 'INSERT' or (TG_OP = 'UPDATE' and OLD.auth_user_id is null)) then
    return new;
  end if;

  -- Exception strictement limitée à la RPC propriétaire : seuls role et roles changent.
  if TG_OP = 'UPDATE'
     and platform_roles_update
     and public.process_is_platform_owner()
     and OLD.role <> 'super_admin'
     and not (coalesce(OLD.roles, array[OLD.role]) @> array['super_admin']::text[])
     and NEW.id is not distinct from OLD.id
     and NEW.auth_user_id is not distinct from OLD.auth_user_id
     and NEW.nom is not distinct from OLD.nom
     and NEW.email is not distinct from OLD.email
     and NEW.telephone is not distinct from OLD.telephone
     and NEW.adresse is not distinct from OLD.adresse
     and NEW.code_postal is not distinct from OLD.code_postal
     and NEW.ville is not distinct from OLD.ville
     and NEW.cabinet_nom is not distinct from OLD.cabinet_nom
     and NEW.statut is not distinct from OLD.statut
     and NEW.portefeuille_id is not distinct from OLD.portefeuille_id
     and NEW.manager_team_id is not distinct from OLD.manager_team_id
     and NEW.color is not distinct from OLD.color
     and NEW.created_at is not distinct from OLD.created_at
     and NEW.is_demo is not distinct from OLD.is_demo
     and NEW.demo_expires_at is not distinct from OLD.demo_expires_at
     and NEW.role = any(NEW.roles)
     and cardinality(NEW.roles) between 1 and 3
     and not ('super_admin' = any(NEW.roles))
     and (select count(distinct r) from unnest(NEW.roles) as r) = cardinality(NEW.roles)
  then
    return new;
  end if;

  -- Exception d'activation créée en 0.6.240 : conservée sans élargissement.
  if TG_OP = 'UPDATE'
     and OLD.auth_user_id is not null
     and OLD.auth_user_id = auth.uid()
     and NEW.auth_user_id is not distinct from OLD.auth_user_id
     and NEW.created_at is not distinct from OLD.created_at
     and NEW.is_demo is not distinct from OLD.is_demo
     and NEW.demo_expires_at is not distinct from OLD.demo_expires_at
     and OLD.statut = 'en_attente'
     and NEW.statut = 'actif'
     and NEW.id is not distinct from OLD.id
     and NEW.nom is not distinct from OLD.nom
     and NEW.email is not distinct from OLD.email
     and NEW.telephone is not distinct from OLD.telephone
     and NEW.adresse is not distinct from OLD.adresse
     and NEW.code_postal is not distinct from OLD.code_postal
     and NEW.ville is not distinct from OLD.ville
     and NEW.cabinet_nom is not distinct from OLD.cabinet_nom
     and NEW.role is not distinct from OLD.role
     and NEW.portefeuille_id is not distinct from OLD.portefeuille_id
     and NEW.manager_team_id is not distinct from OLD.manager_team_id
     and NEW.color is not distinct from OLD.color
     and NEW.roles is not distinct from OLD.roles
     and exists (select 1 from auth.users u where u.id = auth.uid() and nullif(btrim(u.encrypted_password), '') is not null)
     and exists (select 1 from public.process_platform_user_invitations i where i.auth_user_id = auth.uid() and i.team_member_id = OLD.id and i.status = 'sent')
  then
    return new;
  end if;

  actor_role := public.current_team_role();
  if public.is_super_admin() or actor_role = 'admin' then
    return new;
  end if;
  if actor_role not in ('expert','chef_mission','directeur_mission') then
    raise exception 'Action équipe réservée au management';
  end if;
  if TG_OP = 'UPDATE' and OLD.role in ('admin','expert','super_admin') then
    raise exception 'Seul l''Admin peut gérer un compte d''administration ou d''expertise';
  end if;
  if NEW.role in ('admin','expert','super_admin') then
    raise exception 'Seul l''Admin peut attribuer ce rôle';
  end if;
  if NEW.portefeuille_id is distinct from public.current_portefeuille_id() then
    raise exception 'Un manager ne peut modifier que son portefeuille';
  end if;
  return new;
end;
$function$;

create or replace function public.process_platform_update_user_roles(
  p_membre_id text,
  p_role text,
  p_roles text[]
)
returns boolean
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_old_role text;
  v_old_roles text[];
  v_allowed_roles constant text[] := array[
    'admin','expert','directeur_mission','chef_mission',
    'collaborateur','collaborateur_assistant','gestionnaire_paie'
  ];
  v_count integer;
begin
  perform public.process_platform_assert_owner();

  if nullif(btrim(p_membre_id), '') is null then
    raise exception 'Identifiant utilisateur obligatoire.' using errcode = '22023';
  end if;
  if p_roles is null or cardinality(p_roles) < 1 or cardinality(p_roles) > 3 then
    raise exception 'Sélectionnez entre un et trois rôles.' using errcode = '22023';
  end if;
  if p_role is null or not (p_role = any(p_roles)) then
    raise exception 'Le rôle principal doit faire partie des rôles sélectionnés.' using errcode = '22023';
  end if;

  select count(distinct r) into v_count from unnest(p_roles) as r;
  if v_count <> cardinality(p_roles) then
    raise exception 'Un même rôle ne peut pas être sélectionné plusieurs fois.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_roles) as r where not (r = any(v_allowed_roles))) then
    raise exception 'Un ou plusieurs rôles ne sont pas autorisés.' using errcode = '22023';
  end if;
  if 'super_admin' = any(p_roles) then
    raise exception 'Le rôle super_admin ne peut pas être attribué depuis cet espace.' using errcode = '42501';
  end if;

  select t.role, coalesce(t.roles, array[t.role])
    into v_old_role, v_old_roles
    from public.team t
   where t.id = p_membre_id
   for update;
  if not found then
    raise exception 'Utilisateur introuvable.' using errcode = 'P0002';
  end if;
  if v_old_role = 'super_admin' or 'super_admin' = any(v_old_roles) then
    raise exception 'Le compte super_admin est protégé et ne peut pas être modifié ici.' using errcode = '42501';
  end if;

  perform set_config('novacab.platform_roles_update', 'on', true);
  update public.team
     set role = p_role,
         roles = p_roles
   where id = p_membre_id;

  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (
    auth.uid(),
    'platform.users.roles.update',
    p_membre_id,
    jsonb_build_object('ancien_role', v_old_role, 'anciens_roles', v_old_roles,
                       'nouveau_role', p_role, 'nouveaux_roles', p_roles)
  );
  return true;
end;
$$;

revoke all on function public.process_platform_update_user_roles(text, text, text[]) from public, anon;
grant execute on function public.process_platform_update_user_roles(text, text, text[]) to authenticated;
