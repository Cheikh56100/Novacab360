-- NOVACAB — LOT 4 : LCB-FT confidentiel et journalisation des accès
-- Les lectures et écritures passent par des RPC SECURITY DEFINER auditées.
-- Les accès directs PostgREST aux tables confidentielles sont révoqués.
BEGIN;

CREATE OR REPLACE FUNCTION public.lcbft_confidential_assert_access(p_case_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_portefeuille_id text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  SELECT c.portefeuille_id::text INTO v_portefeuille_id
  FROM public.lcbft_cases c
  WHERE c.id=p_case_id
    AND EXISTS (
      SELECT 1 FROM public.team t
      WHERE t.auth_user_id=auth.uid()
        AND t.portefeuille_id::text=c.portefeuille_id::text
        AND lower(coalesce(t.statut,'actif'))='actif'
        AND (
          lower(coalesce(t.role,'')) IN ('expert','associe','admin','super_admin')
          OR coalesce(t.roles,ARRAY[]::text[]) && ARRAY['expert','associe','admin','super_admin']::text[]
        )
    );
  IF v_portefeuille_id IS NULL THEN RAISE EXCEPTION 'Accès confidentiel non autorisé ou dossier inaccessible.' USING errcode='42501'; END IF;
  RETURN v_portefeuille_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.lcbft_confidential_assert_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lcbft_confidential_assert_access(uuid) TO authenticated;

-- Historique : allowlist uniquement, jamais les notes ni les références du coffre.
CREATE OR REPLACE FUNCTION public.lcbft_confidential_declaration_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.case_id IS DISTINCT FROM OLD.case_id
       OR NEW.portefeuille_id IS DISTINCT FROM OLD.portefeuille_id
       OR NEW.client_id IS DISTINCT FROM OLD.client_id
       OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Les rattachements et métadonnées de création sont immuables.' USING errcode='42501';
    END IF;
  END IF;
  INSERT INTO public.lcbft_confidential_declaration_history
    (declaration_id,case_id,portefeuille_id,action,snapshot,changed_by_user_id)
  VALUES (
    NEW.id, NEW.case_id, NEW.portefeuille_id,
    CASE WHEN TG_OP='INSERT' THEN 'created' ELSE 'updated' END,
    pg_catalog.jsonb_build_object(
      'id',NEW.id,
      'internal_reference',NEW.internal_reference,
      'declaration_date',NEW.declaration_date,
      'status',NEW.status,
      'responsible_user_id',NEW.responsible_user_id,
      'created_by_user_id',NEW.created_by_user_id,
      'updated_by_user_id',NEW.updated_by_user_id,
      'created_at',NEW.created_at,
      'updated_at',NEW.updated_at
    ),
    auth.uid()
  );
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.lcbft_confidential_declaration_audit() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.lcbft_confidential_declaration_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.lcbft_confidential_declaration_touch() FROM PUBLIC, anon, authenticated;

-- Enregistre une consultation et retourne la liste dans la même transaction.
CREATE OR REPLACE FUNCTION public.lcbft_list_confidential_declarations(p_case_id uuid)
RETURNS SETOF public.lcbft_confidential_declarations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_portefeuille_id text;
BEGIN
  v_portefeuille_id := public.lcbft_confidential_assert_access(p_case_id);
  INSERT INTO public.lcbft_confidential_declaration_access_log(case_id,portefeuille_id,actor_user_id,action)
  VALUES (p_case_id,v_portefeuille_id,auth.uid(),'open_space');
  RETURN QUERY
    SELECT d.* FROM public.lcbft_confidential_declarations d
    WHERE d.case_id=p_case_id AND d.portefeuille_id=v_portefeuille_id
    ORDER BY d.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.lcbft_list_confidential_declaration_history(p_case_id uuid)
RETURNS TABLE (
  id uuid,
  action text,
  snapshot jsonb,
  changed_at timestamptz,
  changed_by_user_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_portefeuille_id text;
BEGIN
  v_portefeuille_id := public.lcbft_confidential_assert_access(p_case_id);
  INSERT INTO public.lcbft_confidential_declaration_access_log(case_id,portefeuille_id,actor_user_id,action)
  VALUES (p_case_id,v_portefeuille_id,auth.uid(),'read_history');
  RETURN QUERY
    SELECT h.id,h.action,h.snapshot,h.changed_at,h.changed_by_user_id
    FROM public.lcbft_confidential_declaration_history h
    WHERE h.case_id=p_case_id AND h.portefeuille_id=v_portefeuille_id
    ORDER BY h.changed_at DESC LIMIT 100;
END;
$function$;

-- Seul point d'écriture applicatif. Le portefeuille/client sont dérivés du dossier,
-- jamais acceptés du navigateur.
CREATE OR REPLACE FUNCTION public.lcbft_save_confidential_declaration(
  p_declaration_id uuid,
  p_case_id uuid,
  p_internal_reference text,
  p_declaration_date date,
  p_status text,
  p_secure_vault_reference text,
  p_restricted_note text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_portefeuille_id text;
  v_client_id text;
  v_id uuid;
  v_existing public.lcbft_confidential_declarations%ROWTYPE;
BEGIN
  v_portefeuille_id := public.lcbft_confidential_assert_access(p_case_id);
  IF length(btrim(coalesce(p_internal_reference,''))) NOT BETWEEN 2 AND 100 THEN
    RAISE EXCEPTION 'La référence interne doit comporter entre 2 et 100 caractères.' USING errcode='22023';
  END IF;
  IF p_status NOT IN ('preparation','transmise','cloturee') THEN
    RAISE EXCEPTION 'État de suivi invalide.' USING errcode='22023';
  END IF;
  IF length(coalesce(p_secure_vault_reference,'')) > 500 OR length(coalesce(p_restricted_note,'')) > 5000 THEN
    RAISE EXCEPTION 'Une note ou référence dépasse la longueur autorisée.' USING errcode='22023';
  END IF;
  SELECT c.client_id INTO v_client_id FROM public.lcbft_cases c
  WHERE c.id=p_case_id AND c.portefeuille_id=v_portefeuille_id;
  IF v_client_id IS NULL THEN RAISE EXCEPTION 'Dossier client LCB-FT introuvable.' USING errcode='P0002'; END IF;

  IF p_declaration_id IS NULL THEN
    INSERT INTO public.lcbft_confidential_declarations(
      case_id,portefeuille_id,client_id,internal_reference,declaration_date,status,
      responsible_user_id,secure_vault_reference,restricted_note,created_by_user_id,updated_by_user_id
    ) VALUES (
      p_case_id,v_portefeuille_id,v_client_id,btrim(p_internal_reference),p_declaration_date,p_status,
      auth.uid(),coalesce(p_secure_vault_reference,''),coalesce(p_restricted_note,''),auth.uid(),auth.uid()
    ) RETURNING id INTO v_id;
  ELSE
    SELECT * INTO v_existing FROM public.lcbft_confidential_declarations d
    WHERE d.id=p_declaration_id FOR UPDATE;
    IF NOT FOUND OR v_existing.case_id IS DISTINCT FROM p_case_id
       OR v_existing.portefeuille_id IS DISTINCT FROM v_portefeuille_id
       OR v_existing.client_id IS DISTINCT FROM v_client_id THEN
      RAISE EXCEPTION 'Fiche confidentielle inaccessible.' USING errcode='42501';
    END IF;
    UPDATE public.lcbft_confidential_declarations
    SET internal_reference=btrim(p_internal_reference),
        declaration_date=p_declaration_date,
        status=p_status,
        responsible_user_id=auth.uid(),
        secure_vault_reference=coalesce(p_secure_vault_reference,''),
        restricted_note=coalesce(p_restricted_note,''),
        updated_by_user_id=auth.uid()
    WHERE id=p_declaration_id
    RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END;
$function$;

-- Journalisation des accès également disponible pour les autres écrans habilités.
CREATE OR REPLACE FUNCTION public.lcbft_log_confidential_declaration_access(
  p_case_id uuid,
  p_action text DEFAULT 'open_space'
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_portefeuille_id text; v_id uuid;
BEGIN
  IF p_action NOT IN ('open_space','read_history') THEN
    RAISE EXCEPTION 'Action de consultation invalide.' USING errcode='22023';
  END IF;
  v_portefeuille_id := public.lcbft_confidential_assert_access(p_case_id);
  INSERT INTO public.lcbft_confidential_declaration_access_log(case_id,portefeuille_id,actor_user_id,action)
  VALUES (p_case_id,v_portefeuille_id,auth.uid(),p_action) RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

-- Accès direct interdit : toute lecture est maintenant journalisée par RPC.
REVOKE ALL ON TABLE public.lcbft_confidential_declarations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.lcbft_confidential_declaration_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.lcbft_confidential_declaration_access_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.lcbft_confidential_declaration_access_log TO authenticated;

REVOKE ALL ON FUNCTION public.lcbft_list_confidential_declarations(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lcbft_list_confidential_declaration_history(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lcbft_save_confidential_declaration(uuid,uuid,text,date,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.lcbft_log_confidential_declaration_access(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lcbft_list_confidential_declarations(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lcbft_list_confidential_declaration_history(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lcbft_save_confidential_declaration(uuid,uuid,text,date,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lcbft_log_confidential_declaration_access(uuid,text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
