-- NOVACAB 360 — Contrôle d'accès client lors de la création et des transitions du questionnaire LCB-FT.
CREATE OR REPLACE FUNCTION public.lcbft_q_create(p_case uuid, p_reason text DEFAULT NULL::text)
RETURNS public.lcbft_questionnaires
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    c public.lcbft_cases;
    t public.lcbft_questionnaire_templates;
    prev public.lcbft_questionnaires;
    q public.lcbft_questionnaires;
    v_questions jsonb;
    v_answers jsonb := '{}';
    v_custom jsonb := '[]';
    v_n int;
    k text;
    v jsonb;
    v_ids text[];
BEGIN
    SELECT * INTO c
      FROM public.lcbft_cases
     WHERE id = p_case
     FOR UPDATE;

    IF NOT FOUND
       OR NOT public.lcbft_can_access_portefeuille(c.portefeuille_id)
       OR NOT public.pilotage_can_access_client_id(c.portefeuille_id::text, c.client_id) THEN
        RAISE EXCEPTION 'Dossier introuvable ou accès non autorisé'
            USING errcode = '42501';
    END IF;

    IF c.status = 'closed' THEN
        RAISE EXCEPTION 'Dossier clôturé : questionnaire impossible.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.lcbft_questionnaires
        WHERE case_id = p_case AND status IN ('draft', 'pending_validation')
    ) THEN
        RAISE EXCEPTION 'Un questionnaire est déjà en cours pour ce dossier.';
    END IF;

    t := public.lcbft_ensure_template(c.portefeuille_id);

    SELECT coalesce(jsonb_agg(x ORDER BY ord), '[]'::jsonb)
      INTO v_questions
      FROM jsonb_array_elements(t.questions)
           WITH ORDINALITY AS a(x, ord)
     WHERE (x->>'active')::boolean;

    SELECT * INTO prev
      FROM public.lcbft_questionnaires
     WHERE case_id = p_case
     ORDER BY version_number DESC
     LIMIT 1;

    IF FOUND THEN
        IF coalesce(length(btrim(p_reason)), 0) < 5 THEN
            RAISE EXCEPTION 'Le motif de la révision est obligatoire (5 caractères minimum).';
        END IF;

        v_custom := prev.custom_questions;
        v_ids := ARRAY(
            SELECT x->>'id'
            FROM jsonb_array_elements(v_questions || v_custom) x
        );

        FOR k, v IN SELECT * FROM jsonb_each(prev.answers)
        LOOP
            IF k = ANY(v_ids) THEN
                v_answers := v_answers || jsonb_build_object(
                    k, v || '{"confirmed":false}'::jsonb
                );
            END IF;
        END LOOP;

        v_n := prev.version_number + 1;
    ELSE
        v_n := 1;
    END IF;

    INSERT INTO public.lcbft_questionnaires (
        case_id, portefeuille_id, version_number, template_id, template_version,
        questions, custom_questions, answers, general_comment, revision_of,
        revision_reason, created_by_user_id, created_by_name
    )
    VALUES (
        p_case, c.portefeuille_id, v_n, t.id, t.version,
        v_questions, v_custom, v_answers,
        CASE WHEN prev.id IS NOT NULL THEN prev.general_comment ELSE '' END,
        prev.id,
        CASE WHEN prev.id IS NOT NULL THEN btrim(p_reason) END,
        auth.uid(), public.lcbft_actor_name()
    )
    RETURNING * INTO q;

    PERFORM public.lcbft_q_event(
        q,
        CASE WHEN v_n = 1 THEN 'CREATED' ELSE 'REVISION_STARTED' END,
        btrim(p_reason),
        jsonb_build_object(
            'versionNumber', v_n,
            'templateVersion', t.version,
            'questionCount', jsonb_array_length(v_questions)
        )
    );

    RETURN q;
END;
$function$;

CREATE OR REPLACE FUNCTION public.lcbft_q_transition(
    p_id uuid,
    p_action text,
    p_comment text DEFAULT NULL::text
)
RETURNS public.lcbft_questionnaires
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    q public.lcbft_questionnaires;
    v_problems text[];
    v_name text := public.lcbft_actor_name();
    v_prev uuid;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise' USING errcode='42501';
    END IF;

    SELECT * INTO q
      FROM public.lcbft_questionnaires
     WHERE id = p_id
     FOR UPDATE;

    IF NOT FOUND
       OR NOT public.lcbft_can_access_portefeuille(q.portefeuille_id)
       OR NOT EXISTS (
            SELECT 1
              FROM public.lcbft_cases c
             WHERE c.id = q.case_id
               AND c.portefeuille_id = q.portefeuille_id
               AND public.pilotage_can_access_client_id(c.portefeuille_id::text, c.client_id)
       ) THEN
        RAISE EXCEPTION 'Questionnaire introuvable ou accès non autorisé'
            USING errcode = '42501';
    END IF;

    PERFORM set_config('pilotage.transition', 'on', true);

    IF p_action = 'submit' THEN
        IF q.status <> 'draft' THEN
            RAISE EXCEPTION 'Statut % : soumission impossible.', q.status;
        END IF;

        v_problems := public.lcbft_q_problems(q);
        IF array_length(v_problems, 1) > 0 THEN
            RAISE EXCEPTION 'Questionnaire incomplet (% point(s)) : %',
                array_length(v_problems, 1),
                array_to_string(v_problems[1:5], ' ; ');
        END IF;

        UPDATE public.lcbft_questionnaires
           SET status = 'pending_validation',
               submitted_at = now(),
               submitted_by_user_id = auth.uid(),
               submitted_by_name = v_name,
               row_version = row_version + 1
         WHERE id = q.id
        RETURNING * INTO q;

        PERFORM public.lcbft_q_event(q, 'SUBMITTED', p_comment);

    ELSIF p_action IN ('validate', 'reject') THEN
        IF q.status <> 'pending_validation' THEN
            RAISE EXCEPTION 'Statut % : décision impossible.', q.status;
        END IF;

        IF NOT public.lcbft_is_approver_for(q.portefeuille_id) THEN
            RAISE EXCEPTION 'Réservé aux associés / experts'
                USING errcode = '42501';
        END IF;

        IF auth.uid() IN (q.submitted_by_user_id, q.created_by_user_id)
           AND NOT public.lcbft_allow_self_validation_for(q.portefeuille_id) THEN
            RAISE EXCEPTION 'Vous ne pouvez pas valider un questionnaire que vous avez saisi ou soumis (contrôle à quatre yeux).'
                USING errcode = '42501';
        END IF;

        IF p_action = 'reject' THEN
            IF coalesce(length(btrim(p_comment)), 0) < 5 THEN
                RAISE EXCEPTION 'Un commentaire est obligatoire pour refuser.';
            END IF;

            UPDATE public.lcbft_questionnaires
               SET status = 'draft',
                   submitted_at = NULL,
                   submitted_by_user_id = NULL,
                   submitted_by_name = NULL,
                   row_version = row_version + 1
             WHERE id = q.id
            RETURNING * INTO q;

            PERFORM public.lcbft_q_event(q, 'REJECTED', btrim(p_comment));
        ELSE
            SELECT id INTO v_prev
              FROM public.lcbft_questionnaires
             WHERE case_id = q.case_id
               AND status = 'validated'
               AND id <> q.id;

            IF v_prev IS NOT NULL THEN
                UPDATE public.lcbft_questionnaires
                   SET status = 'superseded',
                       row_version = row_version + 1
                 WHERE id = v_prev;

                PERFORM public.lcbft_q_event(
                    (SELECT x FROM public.lcbft_questionnaires x WHERE x.id = v_prev),
                    'SUPERSEDED', NULL,
                    jsonb_build_object('supersededBy', q.version_number)
                );
            END IF;

            UPDATE public.lcbft_questionnaires
               SET status = 'validated',
                   validated_at = now(),
                   validated_by_user_id = auth.uid(),
                   validated_by_name = v_name,
                   validation_comment = nullif(btrim(coalesce(p_comment, '')), ''),
                   row_version = row_version + 1
             WHERE id = q.id
            RETURNING * INTO q;

            PERFORM public.lcbft_q_event(
                q, 'VALIDATED',
                nullif(btrim(coalesce(p_comment, '')), '')
            );
        END IF;

    ELSIF p_action = 'withdraw' THEN
        IF q.status <> 'pending_validation' THEN
            RAISE EXCEPTION 'Seule une soumission en attente peut être retirée.';
        END IF;

        IF auth.uid() IS DISTINCT FROM q.submitted_by_user_id
           AND NOT public.lcbft_is_approver_for(q.portefeuille_id) THEN
            RAISE EXCEPTION 'Seul l''auteur de la soumission ou un valideur peut la retirer.'
                USING errcode = '42501';
        END IF;

        UPDATE public.lcbft_questionnaires
           SET status = 'draft',
               submitted_at = NULL,
               submitted_by_user_id = NULL,
               submitted_by_name = NULL,
               row_version = row_version + 1
         WHERE id = q.id
        RETURNING * INTO q;

        PERFORM public.lcbft_q_event(q, 'WITHDRAWN', p_comment);
    ELSE
        RAISE EXCEPTION 'Action inconnue : %', p_action;
    END IF;

    RETURN q;
END;
$function$;
