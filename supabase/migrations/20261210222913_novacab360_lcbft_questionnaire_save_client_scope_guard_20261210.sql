-- NOVACAB 360 — Ajout du contrôle d'accès au client parent lors de la sauvegarde du questionnaire.
DO $migration$
DECLARE
  v_def text;
  v_old text := 'OR NOT public.lcbft_can_access_portefeuille(q.portefeuille_id) THEN';
  v_new text := $replacement$
OR NOT public.lcbft_can_access_portefeuille(q.portefeuille_id)
       OR NOT EXISTS (
            SELECT 1
              FROM public.lcbft_cases c
             WHERE c.id = q.case_id
               AND c.portefeuille_id = q.portefeuille_id
               AND public.pilotage_can_access_client_id(c.portefeuille_id::text, c.client_id)
       ) THEN
$replacement$;
BEGIN
  SELECT pg_get_functiondef('public.lcbft_q_save(uuid,jsonb,jsonb,text,integer)'::regprocedure)
    INTO v_def;
  IF length(v_def) - length(replace(v_def, v_old, '')) <> length(v_old) THEN
    RAISE EXCEPTION 'Le point de contrôle attendu de lcbft_q_save est absent ou ambigu; migration annulée.';
  END IF;
  v_def := replace(v_def, v_old, v_new);
  EXECUTE v_def;
END;
$migration$;
