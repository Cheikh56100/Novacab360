-- NOVACAB PROCESS 0.6.240 — Activation automatique après création du mot de passe
-- Migration à examiner puis à exécuter manuellement par le propriétaire du projet.
--
-- Sécurité :
-- - aucune policy RLS n'est modifiée ;
-- - l'exception du trigger ne concerne que le passage en_attente -> actif
--   de sa propre fiche team ;
-- - le mot de passe doit réellement exister dans auth.users.encrypted_password ;
-- - une invitation plateforme correspondante doit encore être au statut sent ;
-- - tous les autres champs de team doivent rester strictement inchangés.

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
begin
  -- Migration contrôlée : uniquement le remplissage de roles à partir de role.
  -- Aucun champ métier ne peut être modifié via ce bypass.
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

  -- Exception étroitement limitée : un invité peut activer uniquement sa
  -- propre fiche après définition effective d'un mot de passe.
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
     and exists (
       select 1
         from auth.users u
        where u.id = auth.uid()
          and nullif(btrim(u.encrypted_password), '') is not null
     )
     and exists (
       select 1
         from public.process_platform_user_invitations i
        where i.auth_user_id = auth.uid()
          and i.team_member_id = OLD.id
          and i.status = 'sent'
     )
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

create or replace function public.process_activate_invited_team_member()
returns boolean
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_team_id text;
  v_encrypted_password text;
  v_metadata jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentification requise.' using errcode = '28000';
  end if;

  select u.raw_user_meta_data, u.encrypted_password
    into v_metadata, v_encrypted_password
    from auth.users u
   where u.id = v_user_id;

  if not found then
    raise exception 'Utilisateur Auth introuvable.' using errcode = 'P0002';
  end if;

  -- Le flag metadata seul n'est pas une preuve : on vérifie aussi le hash
  -- de mot de passe effectivement enregistré par Supabase Auth.
  if coalesce((v_metadata ->> 'password_setup_completed')::boolean, false) is not true
     or coalesce((v_metadata ->> 'invited_by_platform')::boolean, true) is not false
     or nullif(btrim(v_encrypted_password), '') is null then
    raise exception 'La création du mot de passe invité doit être terminée avant activation.'
      using errcode = '42501';
  end if;

  select i.team_member_id
    into v_team_id
    from public.process_platform_user_invitations i
   where i.auth_user_id = v_user_id
     and i.status = 'sent';

  if v_team_id is null then
    -- Appel idempotent : un compte déjà activé par ce parcours reste accepté.
    select t.id into v_team_id
      from public.team t
     where t.auth_user_id = v_user_id
       and t.statut = 'actif'
     limit 1;
    if v_team_id is not null then
      return true;
    end if;
    raise exception 'Aucune invitation plateforme en attente ne correspond à cet utilisateur.'
      using errcode = 'P0002';
  end if;

  update public.team t
     set statut = 'actif'
   where t.id = v_team_id
     and t.auth_user_id = v_user_id
     and t.statut = 'en_attente'
   returning t.id into v_team_id;

  if v_team_id is null then
    raise exception 'La fiche équipe invitée est introuvable ou n''est plus en attente.'
      using errcode = 'P0002';
  end if;

  update public.process_platform_user_invitations i
     set status = 'accepted',
         accepted_at = coalesce(i.accepted_at, now()),
         last_error = null
   where i.auth_user_id = v_user_id
     and i.status = 'sent';

  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (
    v_user_id,
    'platform.invitation.activated',
    v_team_id,
    jsonb_build_object('source', 'password_setup', 'statut', 'actif')
  );

  return true;
end;
$$;

revoke all on function public.process_activate_invited_team_member() from public, anon;
grant execute on function public.process_activate_invited_team_member() to authenticated;
