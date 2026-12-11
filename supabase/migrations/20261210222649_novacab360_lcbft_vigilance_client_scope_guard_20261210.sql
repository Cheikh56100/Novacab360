-- NOVACAB 360 — Vérification d'accès au dossier client avant sauvegarde de la vigilance LCB-FT.
CREATE OR REPLACE FUNCTION public.lcbft_vigilance_save(
  p_case_id uuid,
  p_client_id text,
  p_version_number integer,
  p_vigilance_level text,
  p_assessment_data jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_portefeuille text := public.pilotage_my_portefeuille();
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise' USING errcode='42501';
  END IF;

  IF v_portefeuille IS NULL
     OR p_client_id IS NULL
     OR NOT public.pilotage_can_access_client_id(v_portefeuille, p_client_id) THEN
    RAISE EXCEPTION 'Dossier introuvable ou accès non autorisé'
      USING errcode='42501';
  END IF;

  IF p_vigilance_level NOT IN ('simplified','standard','enhanced') THEN
    RAISE EXCEPTION 'Niveau de vigilance invalide' USING errcode='22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.lcbft_cases c
    WHERE c.id = p_case_id
      AND c.client_id = p_client_id
      AND c.portefeuille_id = v_portefeuille
  ) THEN
    RAISE EXCEPTION 'Dossier introuvable ou hors périmètre'
      USING errcode='42501';
  END IF;

  INSERT INTO public.lcbft_vigilance_assessments(
    case_id, portefeuille_id, client_id, version_number, vigilance_level,
    assessment_data, created_by_user_id
  ) VALUES (
    p_case_id, v_portefeuille, p_client_id, p_version_number, p_vigilance_level,
    coalesce(p_assessment_data, '{}'::jsonb), auth.uid()
  ) RETURNING id INTO v_id;

  UPDATE public.lcbft_cases
     SET vigilance_level = p_vigilance_level,
         next_review_at = nullif(p_assessment_data->>'next_review_at','')::timestamptz,
         updated_by_user_id = auth.uid()
   WHERE id = p_case_id
     AND portefeuille_id = v_portefeuille;

  RETURN v_id;
END;
$function$;
