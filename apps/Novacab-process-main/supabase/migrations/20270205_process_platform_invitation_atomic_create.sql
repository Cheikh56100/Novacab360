-- NOVACAB PROCESS — Correctif invitations 0.2
-- Objectifs : autoriser l'INSERT plateforme via RPC avec double contrôle propriétaire
-- et créer team + suivi invitation + audit dans une seule transaction PostgreSQL.
-- À exécuter après vérification de l'historique réel des migrations.

CREATE OR REPLACE FUNCTION public.enforce_team_role_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
declare
  actor_role text;
  sync_mode boolean := coalesce(current_setting('novacab.auth_team_sync', true), '') = 'on';
  roles_backfill boolean := coalesce(current_setting('novacab.roles_backfill', true), '') = 'on';
  platform_insert_mode boolean := coalesce(current_setting('novacab.platform_team_insert', true), '') = 'on';
begin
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

  -- Le marqueur n'est jamais une autorisation à lui seul : le propriétaire
  -- est revérifié depuis auth.uid() dans le contexte de la requête appelante.
  if platform_insert_mode and TG_OP = 'INSERT' then
    perform public.process_platform_assert_owner();
    if NEW.auth_user_id is null or NEW.statut <> 'en_attente' then
      raise exception 'Création de membre plateforme invalide';
    end if;
    return new;
  end if;

  if sync_mode
     and NEW.auth_user_id = auth.uid()
     and NEW.role = 'collaborateur'
     and (TG_OP = 'INSERT' or (TG_OP = 'UPDATE' and OLD.auth_user_id is null)) then
    return new;
  end if;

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
       select 1 from auth.users u
        where u.id = auth.uid()
          and nullif(btrim(u.encrypted_password), '') is not null
     )
     and exists (
       select 1 from public.process_platform_user_invitations i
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

CREATE OR REPLACE FUNCTION public.process_platform_create_team_member(
  p_id text,
  p_nom text,
  p_email text,
  p_auth_user_id uuid,
  p_portefeuille_id text,
  p_role text,
  p_roles text[]
)
RETURNS public.team
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_team public.team;
  v_roles text[];
  v_allowed text[] := ARRAY[
    'admin', 'expert', 'directeur_mission', 'chef_mission',
    'collaborateur', 'collaborateur_assistant', 'gestionnaire_paie'
  ];
BEGIN
  PERFORM public.process_platform_assert_owner();

  IF p_id IS NULL OR btrim(p_id) = '' THEN
    RAISE EXCEPTION 'Identifiant membre obligatoire';
  END IF;
  IF p_nom IS NULL OR btrim(p_nom) = '' THEN
    RAISE EXCEPTION 'Nom obligatoire';
  END IF;
  IF p_email IS NULL OR btrim(p_email) = '' THEN
    RAISE EXCEPTION 'Adresse e-mail obligatoire';
  END IF;
  IF p_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Identifiant Auth obligatoire';
  END IF;
  IF p_portefeuille_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.portefeuilles WHERE id = p_portefeuille_id
  ) THEN
    RAISE EXCEPTION 'Cabinet introuvable';
  END IF;
  IF p_roles IS NULL OR cardinality(p_roles) < 1 OR cardinality(p_roles) > 3 THEN
    RAISE EXCEPTION 'Un utilisateur doit avoir entre 1 et 3 rôles';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(p_roles) AS r
    WHERE r IS NULL OR NOT (r = ANY(v_allowed))
  ) THEN
    RAISE EXCEPTION 'Un ou plusieurs rôles ne sont pas autorisés';
  END IF;
  IF cardinality(ARRAY(SELECT DISTINCT r FROM unnest(p_roles) AS r)) <> cardinality(p_roles) THEN
    RAISE EXCEPTION 'Les rôles ne doivent pas être dupliqués';
  END IF;
  IF p_role IS NULL OR NOT (p_role = ANY(p_roles)) THEN
    RAISE EXCEPTION 'Le rôle principal doit figurer dans les rôles attribués';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.team WHERE lower(email) = lower(trim(p_email))
  ) THEN
    RAISE EXCEPTION 'Cette adresse possède déjà une fiche membre';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.process_platform_user_invitations
    WHERE auth_user_id = p_auth_user_id OR lower(email) = lower(trim(p_email))
  ) THEN
    RAISE EXCEPTION 'Une invitation existe déjà pour cette adresse ou ce compte';
  END IF;

  PERFORM set_config('novacab.platform_team_insert', 'on', true);

  INSERT INTO public.team (
    id, nom, email, color, role, roles, statut, portefeuille_id, auth_user_id
  ) VALUES (
    p_id, trim(p_nom), lower(trim(p_email)), '#3B82F6', p_role, p_roles,
    'en_attente', p_portefeuille_id, p_auth_user_id
  ) RETURNING * INTO v_team;

  -- Enregistrement atomique : si cette insertion échoue, l'INSERT team et
  -- l'audit ci-dessous sont annulés avec toute la transaction RPC.
  INSERT INTO public.process_platform_user_invitations (
    team_member_id, auth_user_id, portefeuille_id, email, invited_by, status
  ) VALUES (
    p_id, p_auth_user_id, p_portefeuille_id, lower(trim(p_email)), auth.uid(), 'sent'
  );

  INSERT INTO public.process_platform_audit_log (user_id, action, cible, detail)
  VALUES (
    auth.uid(), 'platform.user.invited', p_id,
    jsonb_build_object(
      'email', lower(trim(p_email)), 'nom', trim(p_nom),
      'portefeuille_id', p_portefeuille_id, 'role', p_role, 'roles', p_roles
    )
  );

  RETURN v_team;
END;
$function$;

REVOKE ALL ON FUNCTION public.process_platform_create_team_member(text,text,text,uuid,text,text,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_platform_create_team_member(text,text,text,uuid,text,text,text[]) TO authenticated;

-- La table de suivi reste inaccessible directement aux utilisateurs.
REVOKE ALL ON TABLE public.process_platform_user_invitations FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.process_platform_user_invitations TO service_role;
