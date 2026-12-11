-- NOVACAB 360 — Suivi Avis: persistance partagée, imports idempotents et RLS par dossier.
-- Les données fiscales détaillées ne sont jamais accessibles sur le seul critère du portefeuille.

CREATE TABLE IF NOT EXISTS public.novacab_tax_notice_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portefeuille_id text NOT NULL REFERENCES public.portefeuilles(id) ON DELETE CASCADE,
  source_fingerprint text NOT NULL CHECK (source_fingerprint ~ '^[0-9a-f]{64}$'),
  campaign_year text,
  source_generated_at timestamptz,
  dossier_count integer NOT NULL DEFAULT 0 CHECK (dossier_count >= 0),
  saved_count integer NOT NULL DEFAULT 0 CHECK (saved_count >= 0),
  ignored_count integer NOT NULL DEFAULT 0 CHECK (ignored_count >= 0),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT novacab_tax_notice_imports_fingerprint_uk UNIQUE (portefeuille_id, source_fingerprint)
);

CREATE TABLE IF NOT EXISTS public.novacab_tax_notice_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id uuid NOT NULL REFERENCES public.novacab_tax_notice_imports(id) ON DELETE CASCADE,
  portefeuille_id text NOT NULL REFERENCES public.portefeuilles(id) ON DELETE CASCADE,
  client_id text REFERENCES public.clients(id) ON DELETE SET NULL,
  siren text NOT NULL CHECK (siren ~ '^[0-9]{9}$'),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT novacab_tax_notice_records_import_siren_uk UNIQUE (import_id, siren)
);

CREATE INDEX IF NOT EXISTS novacab_tax_notice_imports_portfolio_created_idx
  ON public.novacab_tax_notice_imports (portefeuille_id, created_at DESC);
CREATE INDEX IF NOT EXISTS novacab_tax_notice_records_import_idx
  ON public.novacab_tax_notice_records (import_id);
CREATE INDEX IF NOT EXISTS novacab_tax_notice_records_client_idx
  ON public.novacab_tax_notice_records (portefeuille_id, client_id);

ALTER TABLE public.novacab_tax_notice_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.novacab_tax_notice_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS novacab_tax_notice_imports_select_scope ON public.novacab_tax_notice_imports;
CREATE POLICY novacab_tax_notice_imports_select_scope
  ON public.novacab_tax_notice_imports
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (
      portefeuille_id = public.current_portefeuille_id()
      AND public.is_current_user_active()
    )
  );

DROP POLICY IF EXISTS novacab_tax_notice_records_select_scope ON public.novacab_tax_notice_records;
CREATE POLICY novacab_tax_notice_records_select_scope
  ON public.novacab_tax_notice_records
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (
      portefeuille_id = public.current_portefeuille_id()
      AND public.is_current_user_active()
      AND (
        public.current_user_full_dossier_scope()
        OR EXISTS (
          SELECT 1
          FROM public.clients c
          WHERE c.id = novacab_tax_notice_records.client_id
            AND c.portefeuille_id = novacab_tax_notice_records.portefeuille_id
            AND public.pilotage_can_access_client_data(c.portefeuille_id, c.data)
        )
      )
    )
  );

-- Les écritures passent exclusivement par la RPC ci-dessous afin de vérifier
-- le portefeuille, le SIREN et le périmètre d'accès à chaque dossier.
REVOKE ALL ON public.novacab_tax_notice_imports FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.novacab_tax_notice_records FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.novacab_tax_notice_imports, public.novacab_tax_notice_records TO authenticated;

CREATE OR REPLACE FUNCTION public.pilotage_import_tax_notices(
  p_payload jsonb,
  p_fingerprint text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_portefeuille_id text := public.current_portefeuille_id();
  v_import_id uuid;
  v_campaign_year text;
  v_generated_at timestamptz;
  v_item jsonb;
  v_siren text;
  v_client_id text;
  v_client_data jsonb;
  v_match_count integer;
  v_saved integer := 0;
  v_ignored integer := 0;
  v_is_full_scope boolean := public.current_user_full_dossier_scope();
BEGIN
  IF v_user_id IS NULL OR NOT public.is_current_user_active() THEN
    RAISE EXCEPTION 'Authentification active requise.' USING ERRCODE = '42501';
  END IF;
  IF v_portefeuille_id IS NULL THEN
    RAISE EXCEPTION 'Aucun portefeuille actif associé à cet utilisateur.' USING ERRCODE = '42501';
  END IF;
  IF p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Empreinte de fichier invalide.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
     OR p_payload->>'schema' IS DISTINCT FROM 'suivi-avis/1'
     OR jsonb_typeof(p_payload->'dossiers') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Format Suivi Avis non pris en charge.' USING ERRCODE = '22023';
  END IF;
  IF pg_column_size(p_payload) > 20971520 OR jsonb_array_length(p_payload->'dossiers') > 5000 THEN
    RAISE EXCEPTION 'Import trop volumineux.' USING ERRCODE = '22023';
  END IF;

  v_campaign_year := nullif(p_payload->>'annee', '');
  IF v_campaign_year IS NOT NULL AND v_campaign_year !~ '^[0-9]{4}$' THEN
    v_campaign_year := NULL;
  END IF;
  BEGIN
    v_generated_at := nullif(p_payload->>'genereLe', '')::timestamptz;
  EXCEPTION WHEN others THEN
    v_generated_at := NULL;
  END;

  INSERT INTO public.novacab_tax_notice_imports (
    portefeuille_id, source_fingerprint, campaign_year, source_generated_at,
    dossier_count, created_by
  ) VALUES (
    v_portefeuille_id, p_fingerprint, v_campaign_year, v_generated_at,
    jsonb_array_length(p_payload->'dossiers'), v_user_id
  )
  ON CONFLICT (portefeuille_id, source_fingerprint) DO NOTHING
  RETURNING id INTO v_import_id;

  IF v_import_id IS NULL THEN
    SELECT id INTO v_import_id
    FROM public.novacab_tax_notice_imports
    WHERE portefeuille_id = v_portefeuille_id
      AND source_fingerprint = p_fingerprint;
    RETURN jsonb_build_object(
      'import_id', v_import_id, 'duplicate', true,
      'saved_count', 0, 'ignored_count', 0
    );
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_payload->'dossiers') LOOP
    v_siren := regexp_replace(coalesce(v_item->>'siren', ''), '[[:space:]]', '', 'g');
    IF v_siren !~ '^\d{9}$' THEN
      RAISE EXCEPTION 'SIREN invalide dans le fichier importé.' USING ERRCODE = '22023';
    END IF;

    v_client_id := NULL;
    v_client_data := NULL;
    SELECT count(*)
      INTO v_match_count
    FROM public.clients c
    WHERE c.portefeuille_id = v_portefeuille_id
      AND regexp_replace(coalesce(c.data->>'siren', ''), '[[:space:]]', '', 'g') = v_siren;

    IF v_match_count = 1 THEN
      SELECT c.id, c.data INTO v_client_id, v_client_data
      FROM public.clients c
      WHERE c.portefeuille_id = v_portefeuille_id
        AND regexp_replace(coalesce(c.data->>'siren', ''), '[[:space:]]', '', 'g') = v_siren
      LIMIT 1;
      IF NOT public.pilotage_can_access_client_data(v_portefeuille_id, v_client_data) THEN
        v_ignored := v_ignored + 1;
        CONTINUE;
      END IF;
    ELSIF NOT v_is_full_scope THEN
      -- Les dossiers non rapprochés ou ambigus restent réservés aux profils
      -- ayant déjà un périmètre complet sur le portefeuille.
      v_ignored := v_ignored + 1;
      CONTINUE;
    ELSE
      v_client_id := NULL;
    END IF;

    INSERT INTO public.novacab_tax_notice_records (
      import_id, portefeuille_id, client_id, siren, data
    ) VALUES (
      v_import_id, v_portefeuille_id, v_client_id, v_siren, v_item
    );
    v_saved := v_saved + 1;
  END LOOP;

  UPDATE public.novacab_tax_notice_imports
  SET saved_count = v_saved, ignored_count = v_ignored
  WHERE id = v_import_id;

  RETURN jsonb_build_object(
    'import_id', v_import_id, 'duplicate', false,
    'saved_count', v_saved, 'ignored_count', v_ignored
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.pilotage_import_tax_notices(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_import_tax_notices(jsonb, text) TO authenticated;

COMMENT ON TABLE public.novacab_tax_notice_imports IS
  'Historique des imports Suivi Avis par portefeuille; ne contient pas les données fiscales détaillées.';
COMMENT ON TABLE public.novacab_tax_notice_records IS
  'Données fiscales importées depuis Suivi Avis, isolées par portefeuille et périmètre dossier RLS.';
COMMENT ON FUNCTION public.pilotage_import_tax_notices(jsonb, text) IS
  'Import idempotent Suivi Avis; rapprochement SIREN et filtrage du périmètre de dossiers côté serveur.';
