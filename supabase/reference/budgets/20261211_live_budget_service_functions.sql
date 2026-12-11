-- SNAPSHOT DE REFERENCE UNIQUEMENT — NE PAS EXECUTER COMME MIGRATION.
-- Definitions relues sur le projet ybewryneaksqhtlagvxk le 11/12/2026.
-- Les fonctions sont déjà présentes et leurs ACL ont été vérifiées en lecture seule.

CREATE OR REPLACE FUNCTION public.process_set_client_budget_service(
  p_client_id text,
  p_service_code text,
  p_quantity numeric,
  p_unit_price_ht numeric,
  p_effective_date date,
  p_active boolean DEFAULT true
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_portefeuille_id text;
  v_frequency text;
  v_old public.process_client_budget_services%ROWTYPE;
  v_new_id uuid;
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
  v_event text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.' USING errcode = '42501';
  END IF;
  IF p_effective_date IS NULL THEN
    RAISE EXCEPTION 'La date d’effet est obligatoire.' USING errcode = '22023';
  END IF;
  IF p_client_id IS NULL OR btrim(p_client_id) = '' THEN
    RAISE EXCEPTION 'Identifiant dossier obligatoire.' USING errcode = '22023';
  END IF;
  IF p_service_code IS NULL OR p_service_code NOT IN
    ('comptabilite', 'box', 'paie', 'bilan', 'ag_ago') THEN
    RAISE EXCEPTION 'Prestation inconnue.' USING errcode = '22023';
  END IF;
  IF p_active IS NULL THEN
    RAISE EXCEPTION 'Le statut actif/inactif est obligatoire.' USING errcode = '22023';
  END IF;

  v_frequency := CASE
    WHEN p_service_code IN ('comptabilite', 'box', 'paie') THEN 'monthly'
    ELSE 'annual'
  END;

  SELECT c.portefeuille_id::text INTO v_portefeuille_id
  FROM public.clients AS c WHERE c.id::text = p_client_id;

  IF v_portefeuille_id IS NULL OR NOT public.process_is_admin(v_portefeuille_id) THEN
    RAISE EXCEPTION 'Dossier inaccessible ou droits budgétaires insuffisants.' USING errcode = '42501';
  END IF;

  PERFORM 1 FROM public.clients AS c
  WHERE c.id::text = p_client_id AND c.portefeuille_id::text = v_portefeuille_id
  FOR UPDATE;

  SELECT s.* INTO v_old
  FROM public.process_client_budget_services AS s
  WHERE s.portefeuille_id = v_portefeuille_id
    AND s.client_id = p_client_id
    AND s.service_code = p_service_code
    AND s.effective_to IS NULL
  FOR UPDATE;

  IF FOUND THEN
    IF p_effective_date <= v_old.effective_from THEN
      RAISE EXCEPTION 'La date d’effet doit être postérieure au début de la dernière version.' USING errcode = '22023';
    END IF;
    v_before := pg_catalog.to_jsonb(v_old);
    UPDATE public.process_client_budget_services
    SET effective_to = p_effective_date - 1 WHERE id = v_old.id;
  END IF;

  IF p_active THEN
    IF p_quantity IS NULL OR p_quantity <= 0
       OR p_unit_price_ht IS NULL OR p_unit_price_ht < 0 THEN
      RAISE EXCEPTION 'Quantité positive et prix unitaire HT positif ou nul obligatoires.' USING errcode = '22023';
    END IF;
    INSERT INTO public.process_client_budget_services (
      portefeuille_id, client_id, service_code, billing_frequency,
      quantity, unit_price_ht, effective_from, created_by
    ) VALUES (
      v_portefeuille_id, p_client_id, p_service_code, v_frequency,
      p_quantity, p_unit_price_ht, p_effective_date, auth.uid()
    ) RETURNING id INTO v_new_id;

    SELECT pg_catalog.to_jsonb(s) INTO v_after
    FROM public.process_client_budget_services AS s WHERE s.id = v_new_id;
    v_event := CASE WHEN v_old.id IS NULL THEN 'activated' ELSE 'modified' END;
  ELSE
    IF v_old.id IS NULL THEN
      RAISE EXCEPTION 'Aucune prestation active à désactiver.' USING errcode = 'P0002';
    END IF;
    v_new_id := v_old.id;
    v_event := 'deactivated';
  END IF;

  INSERT INTO public.process_client_budget_service_events (
    portefeuille_id, client_id, service_code, event_type, effective_date,
    before_snapshot, after_snapshot, actor_id
  ) VALUES (
    v_portefeuille_id, p_client_id, p_service_code, v_event, p_effective_date,
    v_before, v_after, auth.uid()
  );
  RETURN v_new_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.process_client_budget_service_annual(
  p_budget_year integer,
  p_portefeuille_id text
) RETURNS TABLE(client_id text, service_code text, annual_ht numeric)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_start date;
  v_end date;
  v_days numeric;
BEGIN
  IF p_budget_year NOT BETWEEN 2000 AND 2200 THEN
    RAISE EXCEPTION 'Année budgétaire invalide.' USING errcode = '22023';
  END IF;
  IF p_portefeuille_id IS NULL OR NOT public.process_is_admin(p_portefeuille_id) THEN
    RAISE EXCEPTION 'Consultation budgétaire non autorisée.' USING errcode = '42501';
  END IF;

  v_start := make_date(p_budget_year, 1, 1);
  v_end := make_date(p_budget_year, 12, 31);
  v_days := (v_end - v_start + 1)::numeric;

  RETURN QUERY
  SELECT s.client_id,
         s.service_code,
         round(sum(
           s.quantity * s.unit_price_ht *
           CASE WHEN s.billing_frequency = 'monthly' THEN 12 ELSE 1 END *
           greatest(0, (least(coalesce(s.effective_to, v_end), v_end)
             - greatest(s.effective_from, v_start) + 1))::numeric / v_days
         ), 2) AS annual_ht
  FROM public.process_client_budget_services s
  WHERE s.portefeuille_id = p_portefeuille_id
    AND s.effective_from <= v_end
    AND coalesce(s.effective_to, v_end) >= v_start
  GROUP BY s.client_id, s.service_code
  ORDER BY s.client_id, s.service_code;
END;
$function$;

REVOKE ALL ON FUNCTION public.process_set_client_budget_service(text,text,numeric,numeric,date,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_set_client_budget_service(text,text,numeric,numeric,date,boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.process_client_budget_service_annual(integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_client_budget_service_annual(integer,text) TO authenticated;
