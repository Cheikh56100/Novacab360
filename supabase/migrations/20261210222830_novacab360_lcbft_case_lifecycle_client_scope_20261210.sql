-- NOVACAB 360 — Contrôle d'accès client sur clôture, réouverture et nouveau cycle LCB-FT.
CREATE OR REPLACE FUNCTION public.lcbft_case_close(p_case_id uuid, p_reason text)
RETURNS public.lcbft_cases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
    v_case public.lcbft_cases;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise' USING errcode='42501';
    END IF;

    IF pg_catalog.length(pg_catalog.btrim(coalesce(p_reason, ''))) < 5 THEN
        RAISE EXCEPTION 'Un motif de clôture détaillé est obligatoire' USING errcode='22023';
    END IF;

    UPDATE public.lcbft_cases c
       SET status = 'closed',
           closure_reason = pg_catalog.btrim(p_reason),
           closed_at = pg_catalog.now(),
           closed_by_user_id = auth.uid(),
           updated_by_user_id = auth.uid()
     WHERE c.id = p_case_id
       AND public.lcbft_can_access_portefeuille(c.portefeuille_id)
       AND public.pilotage_can_access_client_id(c.portefeuille_id::text, c.client_id)
       AND c.status = 'validated'
    RETURNING c.* INTO v_case;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dossier introuvable, non validé ou accès non autorisé' USING errcode='42501';
    END IF;

    INSERT INTO public.lcbft_case_events (
        case_id, portefeuille_id, actor_user_id, event_type, after_data
    )
    VALUES (
        v_case.id, v_case.portefeuille_id, auth.uid(), 'CASE_CLOSED',
        pg_catalog.jsonb_build_object(
            'reason', v_case.closure_reason,
            'closed_at', v_case.closed_at
        )
    );

    RETURN v_case;
END;
$function$;

CREATE OR REPLACE FUNCTION public.lcbft_case_reopen(p_case_id uuid, p_reason text)
RETURNS public.lcbft_cases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
    v_case public.lcbft_cases;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise' USING errcode='42501';
    END IF;

    IF pg_catalog.length(pg_catalog.btrim(coalesce(p_reason, ''))) < 5 THEN
        RAISE EXCEPTION 'Un motif de réouverture détaillé est obligatoire' USING errcode='22023';
    END IF;

    UPDATE public.lcbft_cases c
       SET status = 'in_progress',
           reopened_at = pg_catalog.now(),
           reopened_by_user_id = auth.uid(),
           updated_by_user_id = auth.uid()
     WHERE c.id = p_case_id
       AND public.lcbft_can_access_portefeuille(c.portefeuille_id)
       AND public.pilotage_can_access_client_id(c.portefeuille_id::text, c.client_id)
       AND c.status = 'closed'
    RETURNING c.* INTO v_case;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dossier clôturé introuvable ou accès non autorisé' USING errcode='42501';
    END IF;

    INSERT INTO public.lcbft_case_events (
        case_id, portefeuille_id, actor_user_id, event_type, after_data
    )
    VALUES (
        v_case.id, v_case.portefeuille_id, auth.uid(), 'CASE_REOPENED',
        pg_catalog.jsonb_build_object('reason', pg_catalog.btrim(p_reason))
    );

    RETURN v_case;
END;
$function$;

CREATE OR REPLACE FUNCTION public.lcbft_case_new_cycle(p_previous_case_id uuid, p_reason text)
RETURNS public.lcbft_cases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
    v_previous public.lcbft_cases;
    v_new public.lcbft_cases;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise' USING errcode='42501';
    END IF;

    IF pg_catalog.length(pg_catalog.btrim(coalesce(p_reason, ''))) < 5 THEN
        RAISE EXCEPTION 'Un motif de nouveau cycle détaillé est obligatoire' USING errcode='22023';
    END IF;

    SELECT c.*
      INTO v_previous
      FROM public.lcbft_cases c
     WHERE c.id = p_previous_case_id
       AND public.lcbft_can_access_portefeuille(c.portefeuille_id)
       AND public.pilotage_can_access_client_id(c.portefeuille_id::text, c.client_id)
       AND c.status = 'closed'
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Le dossier précédent doit être clôturé et accessible' USING errcode='42501';
    END IF;

    INSERT INTO public.lcbft_cases (
        portefeuille_id, client_id, status, risk_level, vigilance_level,
        created_by_user_id, updated_by_user_id, previous_case_id, opening_reason
    )
    VALUES (
        v_previous.portefeuille_id, v_previous.client_id, 'in_progress',
        'undetermined', 'undetermined', auth.uid(), auth.uid(),
        v_previous.id, pg_catalog.btrim(p_reason)
    )
    RETURNING * INTO v_new;

    INSERT INTO public.lcbft_case_events (
        case_id, portefeuille_id, actor_user_id, event_type, after_data
    )
    VALUES (
        v_new.id, v_new.portefeuille_id, auth.uid(), 'CASE_NEW_CYCLE',
        pg_catalog.jsonb_build_object(
            'previous_case_id', v_previous.id,
            'reason', pg_catalog.btrim(p_reason)
        )
    );

    RETURN v_new;
END;
$function$;
