-- NOVACAB — LOT 1 : identité, rôles et invitations
-- Préparé depuis les migrations 20270114/16/17/18 et les exports Supabase fournis.
-- Non appliqué. À intégrer dans le lot final après rapprochement de la définition distante.
BEGIN;

-- 1.1 Trigger d'équipe : suppression des bypass GUC auth_team_sync et roles_backfill.
-- Le GUC platform_roles_update n'est accepté qu'avec une vérification indépendante
-- du propriétaire de plateforme et une liste blanche stricte de colonnes.
CREATE OR REPLACE FUNCTION public.enforce_team_role_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  actor_role text;
  platform_roles_update boolean := coalesce(current_setting('novacab.platform_roles_update', true), '') = 'on';
BEGIN
  IF TG_OP = 'UPDATE'
     AND platform_roles_update
     AND public.process_is_platform_owner()
     AND OLD.role <> 'super_admin'
     AND NOT (coalesce(OLD.roles, ARRAY[OLD.role]) @> ARRAY['super_admin']::text[])
     AND NEW.id IS NOT DISTINCT FROM OLD.id
     AND NEW.auth_user_id IS NOT DISTINCT FROM OLD.auth_user_id
     AND NEW.nom IS NOT DISTINCT FROM OLD.nom
     AND NEW.email IS NOT DISTINCT FROM OLD.email
     AND NEW.telephone IS NOT DISTINCT FROM OLD.telephone
     AND NEW.adresse IS NOT DISTINCT FROM OLD.adresse
     AND NEW.code_postal IS NOT DISTINCT FROM OLD.code_postal
     AND NEW.ville IS NOT DISTINCT FROM OLD.ville
     AND NEW.cabinet_nom IS NOT DISTINCT FROM OLD.cabinet_nom
     AND NEW.statut IS NOT DISTINCT FROM OLD.statut
     AND NEW.portefeuille_id IS NOT DISTINCT FROM OLD.portefeuille_id
     AND NEW.manager_team_id IS NOT DISTINCT FROM OLD.manager_team_id
     AND NEW.color IS NOT DISTINCT FROM OLD.color
     AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
     AND NEW.is_demo IS NOT DISTINCT FROM OLD.is_demo
     AND NEW.demo_expires_at IS NOT DISTINCT FROM OLD.demo_expires_at
     AND NEW.role = ANY(NEW.roles)
     AND cardinality(NEW.roles) BETWEEN 1 AND 3
     AND NOT ('super_admin' = ANY(NEW.roles))
     AND (SELECT count(DISTINCT r) FROM unnest(NEW.roles) AS r) = cardinality(NEW.roles)
  THEN
    RETURN NEW;
  END IF;

  -- Activation personnelle étroite : uniquement sa propre fiche invitée,
  -- avec invitation encore envoyée et mot de passe réellement présent.
  IF TG_OP = 'UPDATE'
     AND OLD.auth_user_id IS NOT NULL
     AND OLD.auth_user_id = auth.uid()
     AND NEW.auth_user_id IS NOT DISTINCT FROM OLD.auth_user_id
     AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
     AND NEW.is_demo IS NOT DISTINCT FROM OLD.is_demo
     AND NEW.demo_expires_at IS NOT DISTINCT FROM OLD.demo_expires_at
     AND OLD.statut = 'en_attente'
     AND NEW.statut = 'actif'
     AND NEW.id IS NOT DISTINCT FROM OLD.id
     AND NEW.nom IS NOT DISTINCT FROM OLD.nom
     AND NEW.email IS NOT DISTINCT FROM OLD.email
     AND NEW.telephone IS NOT DISTINCT FROM OLD.telephone
     AND NEW.adresse IS NOT DISTINCT FROM OLD.adresse
     AND NEW.code_postal IS NOT DISTINCT FROM OLD.code_postal
     AND NEW.ville IS NOT DISTINCT FROM OLD.ville
     AND NEW.cabinet_nom IS NOT DISTINCT FROM OLD.cabinet_nom
     AND NEW.role IS NOT DISTINCT FROM OLD.role
     AND NEW.portefeuille_id IS NOT DISTINCT FROM OLD.portefeuille_id
     AND NEW.manager_team_id IS NOT DISTINCT FROM OLD.manager_team_id
     AND NEW.color IS NOT DISTINCT FROM OLD.color
     AND NEW.roles IS NOT DISTINCT FROM OLD.roles
     AND EXISTS (
       SELECT 1 FROM auth.users u
       WHERE u.id = auth.uid() AND nullif(btrim(u.encrypted_password), '') IS NOT NULL
     )
     AND EXISTS (
       SELECT 1 FROM public.process_platform_user_invitations i
       WHERE i.auth_user_id = auth.uid()
         AND i.team_member_id = OLD.id
         AND i.portefeuille_id = OLD.portefeuille_id::text
         AND i.status = 'sent'
     )
  THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  actor_role := public.current_team_role();
  IF public.is_super_admin() OR actor_role = 'admin' THEN
    RETURN NEW;
  END IF;
  IF actor_role IS NULL OR actor_role NOT IN ('expert','chef_mission','directeur_mission') THEN
    RAISE EXCEPTION 'Action équipe réservée au management' USING errcode = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND (OLD.role IN ('admin','expert','super_admin')
      OR coalesce(OLD.roles, ARRAY[]::text[]) && ARRAY['admin','expert','super_admin']::text[]) THEN
    RAISE EXCEPTION 'Seul l''Admin peut gérer un compte d''administration ou d''expertise' USING errcode = '42501';
  END IF;
  IF NEW.role IN ('admin','expert','super_admin')
      OR coalesce(NEW.roles, ARRAY[]::text[]) && ARRAY['admin','expert','super_admin']::text[] THEN
    RAISE EXCEPTION 'Seul l''Admin peut attribuer un rôle d''administration ou d''expertise' USING errcode = '42501';
  END IF;
  IF NEW.portefeuille_id IS DISTINCT FROM public.current_portefeuille_id() THEN
    RAISE EXCEPTION 'Un manager ne peut modifier que son portefeuille' USING errcode = '42501';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_team_role_permissions() FROM PUBLIC, anon, authenticated;

-- 1.2 Le listing plateforme est strictement en lecture : aucun changement de statut.
CREATE OR REPLACE FUNCTION public.process_platform_list_users()
RETURNS TABLE (
  membre_id text,
  nom text,
  email text,
  roles text[],
  statut text,
  cabinet text,
  compte boolean,
  derniere_connexion timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  PERFORM public.process_platform_assert_owner();
  INSERT INTO public.process_platform_audit_log(user_id, action, cible, detail)
  VALUES (auth.uid(), 'platform.users.list', 'users', '{}'::jsonb);
  RETURN QUERY
    SELECT t.id::text, coalesce(t.nom,''), coalesce(t.email,u.email,''),
      CASE WHEN t.roles IS NOT NULL THEN ARRAY(SELECT jsonb_array_elements_text(to_jsonb(t.roles))) ELSE ARRAY[coalesce(t.role,'')] END,
      coalesce(t.statut,'actif'), coalesce(t.cabinet_nom,t.portefeuille_id::text,''),
      t.auth_user_id IS NOT NULL, u.last_sign_in_at
    FROM public.team t
    LEFT JOIN auth.users u ON u.id=t.auth_user_id
    ORDER BY coalesce(t.nom,''), coalesce(t.email,u.email,'');
END;
$function$;
REVOKE ALL ON FUNCTION public.process_platform_list_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_platform_list_users() TO authenticated;

-- 1.3 Activation transactionnelle et verrouillée de l'invitation.
CREATE OR REPLACE FUNCTION public.process_activate_invited_team_member()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_metadata jsonb;
  v_password_hash text;
  v_email text;
  v_invitation public.process_platform_user_invitations%ROWTYPE;
  v_team public.team%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.' USING errcode='42501';
  END IF;

  SELECT u.raw_user_meta_data, u.encrypted_password, lower(u.email)
    INTO v_metadata, v_password_hash, v_email
  FROM auth.users u WHERE u.id=v_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Utilisateur Auth introuvable.' USING errcode='P0002'; END IF;
  IF coalesce((v_metadata->>'password_setup_completed')::boolean,false) IS NOT TRUE
     OR coalesce((v_metadata->>'invited_by_platform')::boolean,true) IS NOT FALSE
     OR nullif(btrim(v_password_hash),'') IS NULL THEN
    RAISE EXCEPTION 'La création du mot de passe invité doit être terminée avant activation.' USING errcode='42501';
  END IF;

  SELECT * INTO v_invitation
  FROM public.process_platform_user_invitations i
  WHERE i.auth_user_id=v_user_id AND i.status='sent'
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Idempotence limitée à une invitation effectivement acceptée par ce parcours.
    IF EXISTS (
      SELECT 1 FROM public.process_platform_user_invitations i
      JOIN public.team t ON t.id=i.team_member_id
      WHERE i.auth_user_id=v_user_id AND i.status='accepted'
        AND t.auth_user_id=v_user_id AND lower(coalesce(t.statut,''))='actif'
    ) THEN RETURN true; END IF;
    RAISE EXCEPTION 'Aucune invitation plateforme en attente ne correspond à cet utilisateur.' USING errcode='P0002';
  END IF;

  IF lower(v_invitation.email) IS DISTINCT FROM v_email THEN
    RAISE EXCEPTION 'L''adresse Auth ne correspond pas à l''invitation.' USING errcode='42501';
  END IF;

  SELECT * INTO v_team
  FROM public.team t
  WHERE t.id=v_invitation.team_member_id
  FOR UPDATE;
  IF NOT FOUND
     OR v_team.auth_user_id IS DISTINCT FROM v_user_id
     OR v_team.portefeuille_id::text IS DISTINCT FROM v_invitation.portefeuille_id
     OR lower(coalesce(v_team.email,'')) IS DISTINCT FROM v_email
     OR v_team.statut IS DISTINCT FROM 'en_attente' THEN
    RAISE EXCEPTION 'La fiche équipe invitée ne correspond pas à cette invitation.' USING errcode='42501';
  END IF;

  UPDATE public.team SET statut='actif'
  WHERE id=v_team.id AND auth_user_id=v_user_id AND statut='en_attente';
  IF NOT FOUND THEN RAISE EXCEPTION 'Activation de la fiche équipe impossible.' USING errcode='40001'; END IF;

  UPDATE public.process_platform_user_invitations
  SET status='accepted', accepted_at=coalesce(accepted_at,now()), last_error=NULL
  WHERE id=v_invitation.id AND status='sent';
  IF NOT FOUND THEN RAISE EXCEPTION 'L''invitation a changé pendant son activation.' USING errcode='40001'; END IF;

  INSERT INTO public.process_platform_audit_log(user_id,action,cible,detail)
  VALUES (v_user_id,'platform.invitation.activated',v_team.id,
    jsonb_build_object('source','password_setup','statut','actif','invitation_id',v_invitation.id));
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.process_activate_invited_team_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_activate_invited_team_member() TO authenticated;

-- 1.4 RPC propriétaire existante conservée : la vérification indépendante
-- process_platform_assert_owner + le trigger ci-dessus encadrent le GUC transactionnel.
REVOKE ALL ON FUNCTION public.process_platform_update_user_roles(text,text,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_platform_update_user_roles(text,text,text[]) TO authenticated;

-- 1.5 Le rattachement automatique à partir de métadonnées utilisateur n'est pas
-- appelé par les deux applications auditées : on ferme son exposition API.
DO $$ BEGIN
  IF to_regprocedure('public.ensure_current_user_team()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.ensure_current_user_team() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
