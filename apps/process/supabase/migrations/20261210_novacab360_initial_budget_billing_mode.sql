-- NOVACAB 360 — mode de facturation explicite lors de l'ouverture d'un client.
-- Les montants annuels restent calculés depuis les prestations saisies.
-- Les totaux mensuels ne sont alimentés que si la facturation est explicitement mensuelle.

ALTER TABLE public.ldm_prospects
  ADD COLUMN IF NOT EXISTS billing_mode text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.ldm_prospects'::regclass
      AND conname='ldm_prospects_billing_mode_check'
  ) THEN
    ALTER TABLE public.ldm_prospects
      ADD CONSTRAINT ldm_prospects_billing_mode_check
      CHECK (billing_mode IS NULL OR billing_mode IN ('Mensuel','Annuel'));
  END IF;
END $$;

GRANT SELECT (billing_mode) ON public.ldm_prospects TO authenticated;
GRANT INSERT (billing_mode) ON public.ldm_prospects TO authenticated;
GRANT UPDATE (billing_mode) ON public.ldm_prospects TO authenticated;

CREATE OR REPLACE FUNCTION public.pilotage_sync_initial_client_budget(p_prospect_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_prospect public.ldm_prospects%ROWTYPE;
  v_actor public.team%ROWTYPE;
  v_allowed text[];
  v_roles text[];
  v_payroll_month numeric(14,2);
  v_bilan_ag_year numeric(14,2);
  v_bilan_ag_month numeric(14,2);
  v_accounting_month numeric(14,2);
  v_total_accounting_month numeric(14,2);
  v_total_month numeric(14,2);
  v_annual_payroll numeric(14,2);
  v_annual_accounting numeric(14,2);
  v_annual_total numeric(14,2);
  v_vat_rate numeric(5,4);
  v_billing_mode text;
  v_year integer:=extract(year from now())::integer;
  v_rows integer:=0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.' USING errcode='42501';
  END IF;

  SELECT * INTO v_actor
  FROM public.team
  WHERE auth_user_id=auth.uid() AND lower(coalesce(statut,'actif'))='actif'
  ORDER BY created_at ASC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membre Novacab actif introuvable.' USING errcode='42501';
  END IF;

  SELECT * INTO v_prospect
  FROM public.ldm_prospects
  WHERE id=p_prospect_id
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Prospect introuvable.' USING errcode='P0002';
  END IF;

  IF v_prospect.converted_client_id IS NULL OR v_prospect.opening_status<>'created' THEN
    RAISE EXCEPTION 'Le dossier client doit être créé et validé avant la synchronisation du budget.' USING errcode='42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id=v_prospect.converted_client_id
      AND c.portefeuille_id::text=v_prospect.portefeuille_id::text
  ) THEN
    RAISE EXCEPTION 'Dossier client converti introuvable dans le portefeuille du prospect.' USING errcode='P0002';
  END IF;

  IF NOT public.is_super_admin() THEN
    IF v_actor.portefeuille_id::text IS DISTINCT FROM v_prospect.portefeuille_id::text THEN
      RAISE EXCEPTION 'Accès au portefeuille refusé.' USING errcode='42501';
    END IF;
    SELECT coalesce(s.approver_roles,ARRAY['expert','associe','admin','super_admin']::text[])
      INTO v_allowed
    FROM public.ldm_settings s
    WHERE s.portefeuille_id::text=v_prospect.portefeuille_id::text;
    IF v_allowed IS NULL THEN
      v_allowed:=ARRAY['expert','associe','admin','super_admin'];
    END IF;
    v_roles:=ARRAY[lower(coalesce(v_actor.role,''))]
      || coalesce(ARRAY(SELECT lower(x) FROM unnest(coalesce(v_actor.roles,ARRAY[]::text[])) x),ARRAY[]::text[]);
    IF NOT (v_roles && v_allowed) THEN
      RAISE EXCEPTION 'La synchronisation du budget initial est réservée aux rôles habilités à approuver une ouverture.' USING errcode='42501';
    END IF;
  END IF;

  v_billing_mode:=CASE lower(btrim(coalesce(v_prospect.billing_mode,'')))
    WHEN 'mensuel' THEN 'Mensuel'
    WHEN 'annuel' THEN 'Annuel'
    ELSE 'À confirmer'
  END;

  v_payroll_month:=coalesce(v_prospect.payroll_count,0)*coalesce(v_prospect.payroll_unit_price,0);
  v_bilan_ag_year:=coalesce(v_prospect.bilan_ht,0)+coalesce(v_prospect.ag_ht,0);
  v_bilan_ag_month:=v_bilan_ag_year/12;
  v_accounting_month:=coalesce(v_prospect.accounting_ht,0);

  v_total_accounting_month:=CASE
    WHEN v_billing_mode='Mensuel' THEN v_accounting_month+v_bilan_ag_month
    ELSE NULL
  END;
  v_total_month:=CASE
    WHEN v_billing_mode='Mensuel' THEN v_total_accounting_month+v_payroll_month
    ELSE NULL
  END;

  v_annual_payroll:=v_payroll_month*12;
  v_annual_accounting:=v_accounting_month*12+v_bilan_ag_year;
  v_annual_total:=v_annual_accounting+v_annual_payroll;
  v_vat_rate:=coalesce(v_prospect.vat_billing_rate,20)/100.0;

  INSERT INTO public.process_client_budgets(
    portefeuille_id,budget_year,client_name,client_id,billing_mode,
    payroll_count,unit_price_ht,payroll_ht,accounting_ht,
    bilan_ag_ht,bilan_ag_monthly_ht,total_accounting_monthly_ht,
    total_monthly_ht,annual_payroll_ht,annual_accounting_ht,
    annual_total_ht,annual_accounting_ttc,annual_total_ttc,
    dossier_status,source_file,import_batch_id,imported_by
  ) VALUES (
    v_prospect.portefeuille_id,v_year,v_prospect.company_name,v_prospect.converted_client_id,v_billing_mode,
    v_prospect.payroll_count,v_prospect.payroll_unit_price,v_payroll_month,v_accounting_month,
    v_bilan_ag_year,v_bilan_ag_month,v_total_accounting_month,
    v_total_month,v_annual_payroll,v_annual_accounting,
    v_annual_total,v_annual_accounting*(1+v_vat_rate),v_annual_total*(1+v_vat_rate),
    'Actif','Création client Novacab Process',gen_random_uuid(),auth.uid()
  )
  ON CONFLICT(portefeuille_id,budget_year,client_name) DO NOTHING;
  GET DIAGNOSTICS v_rows=ROW_COUNT;

  RETURN jsonb_build_object(
    'synced',true,'created',v_rows>0,'already_exists',v_rows=0,
    'client_id',v_prospect.converted_client_id,'budget_year',v_year,
    'billing_mode',v_billing_mode,'annual_total_ht',v_annual_total
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.pilotage_sync_initial_client_budget(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_sync_initial_client_budget(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
