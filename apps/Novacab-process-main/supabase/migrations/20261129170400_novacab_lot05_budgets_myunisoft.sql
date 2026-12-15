-- NOVACAB — LOT 5 : budgets, prestations et MyUnisoft
-- Correctifs additifs : révocation TRUNCATE, zone MyUnisoft en lecture seule côté API,
-- modèle versionné des prestations avec date d'effet obligatoire et calcul prorata.
BEGIN;

-- 5.1 Empêcher TRUNCATE (qui contourne RLS) sur les budgets et tables MyUnisoft.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.process_client_budgets FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.process_myunisoft_sync_runs FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.process_myunisoft_entries_staging FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.process_myunisoft_reconciliation_reviews FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.process_myunisoft_reconciliation_events FROM PUBLIC, anon, authenticated;

-- Les écritures de staging, revues et événements sont réservées aux fonctions Edge/RPC serveur.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.process_myunisoft_sync_runs FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.process_myunisoft_entries_staging FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.process_myunisoft_reconciliation_reviews FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.process_myunisoft_reconciliation_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.process_myunisoft_sync_runs TO authenticated;
GRANT SELECT ON TABLE public.process_myunisoft_entries_staging TO authenticated;
GRANT SELECT ON TABLE public.process_myunisoft_reconciliation_reviews TO authenticated;
GRANT SELECT ON TABLE public.process_myunisoft_reconciliation_events TO authenticated;
GRANT ALL ON TABLE public.process_myunisoft_sync_runs TO service_role;
GRANT ALL ON TABLE public.process_myunisoft_entries_staging TO service_role;
GRANT ALL ON TABLE public.process_myunisoft_reconciliation_reviews TO service_role;
GRANT ALL ON TABLE public.process_myunisoft_reconciliation_events TO service_role;

-- 5.2 Prestations budgétaires versionnées : Bilan et AG/AGO indépendants.
CREATE TABLE IF NOT EXISTS public.process_client_budget_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portefeuille_id text NOT NULL,
  client_id text NOT NULL,
  service_code text NOT NULL CHECK (service_code IN ('comptabilite','box','paie','bilan','ag_ago')),
  billing_frequency text NOT NULL CHECK (billing_frequency IN ('monthly','annual')),
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit_price_ht numeric(14,2) NOT NULL CHECK (unit_price_ht >= 0),
  effective_from date NOT NULL,
  effective_to date,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CHECK ((service_code IN ('comptabilite','box','paie') AND billing_frequency='monthly') OR (service_code IN ('bilan','ag_ago') AND billing_frequency='annual'))
);
CREATE UNIQUE INDEX IF NOT EXISTS process_client_budget_services_one_open_version
  ON public.process_client_budget_services(portefeuille_id,client_id,service_code) WHERE effective_to IS NULL;
CREATE INDEX IF NOT EXISTS process_client_budget_services_period_idx
  ON public.process_client_budget_services(portefeuille_id,client_id,effective_from,effective_to);

CREATE TABLE IF NOT EXISTS public.process_client_budget_service_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portefeuille_id text NOT NULL,
  client_id text NOT NULL,
  service_code text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('activated','modified','deactivated')) ,
  effective_date date NOT NULL,
  before_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS process_client_budget_service_events_idx
  ON public.process_client_budget_service_events(portefeuille_id,client_id,effective_date DESC,created_at DESC);

ALTER TABLE public.process_client_budget_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.process_client_budget_service_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS process_client_budget_services_read ON public.process_client_budget_services;
CREATE POLICY process_client_budget_services_read ON public.process_client_budget_services
  FOR SELECT TO authenticated USING (public.process_is_admin(portefeuille_id));
DROP POLICY IF EXISTS process_client_budget_service_events_read ON public.process_client_budget_service_events;
CREATE POLICY process_client_budget_service_events_read ON public.process_client_budget_service_events
  FOR SELECT TO authenticated USING (public.process_is_admin(portefeuille_id));
REVOKE ALL ON public.process_client_budget_services FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.process_client_budget_service_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.process_client_budget_services TO authenticated;
GRANT SELECT ON public.process_client_budget_service_events TO authenticated;
GRANT ALL ON public.process_client_budget_services TO service_role;
GRANT ALL ON public.process_client_budget_service_events TO service_role;

CREATE OR REPLACE FUNCTION public.process_set_client_budget_service(
  p_client_id text, p_service_code text, p_quantity numeric, p_unit_price_ht numeric,
  p_effective_date date, p_active boolean DEFAULT true
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_portefeuille_id text; v_frequency text; v_old public.process_client_budget_services%ROWTYPE;
  v_new_id uuid; v_before jsonb := '{}'::jsonb; v_after jsonb := '{}'::jsonb; v_event text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentification requise.' USING errcode='42501'; END IF;
  IF p_effective_date IS NULL THEN RAISE EXCEPTION 'La date d’effet est obligatoire.' USING errcode='22023'; END IF;
  IF p_service_code NOT IN ('comptabilite','box','paie','bilan','ag_ago') THEN RAISE EXCEPTION 'Prestation inconnue.' USING errcode='22023'; END IF;
  v_frequency := CASE WHEN p_service_code IN ('comptabilite','box','paie') THEN 'monthly' ELSE 'annual' END;
  SELECT c.portefeuille_id::text INTO v_portefeuille_id FROM public.clients c WHERE c.id::text=p_client_id;
  IF v_portefeuille_id IS NULL OR NOT public.process_is_admin(v_portefeuille_id) THEN
    RAISE EXCEPTION 'Dossier inaccessible ou droits budgétaires insuffisants.' USING errcode='42501';
  END IF;
  PERFORM 1 FROM public.clients c WHERE c.id::text=p_client_id AND c.portefeuille_id::text=v_portefeuille_id FOR UPDATE;
  SELECT * INTO v_old FROM public.process_client_budget_services s
    WHERE s.portefeuille_id=v_portefeuille_id AND s.client_id=p_client_id
      AND s.service_code=p_service_code AND s.effective_to IS NULL FOR UPDATE;
  IF FOUND THEN
    IF p_effective_date <= v_old.effective_from THEN
      RAISE EXCEPTION 'La date d’effet doit être postérieure à la dernière version de la prestation.' USING errcode='22023';
    END IF;
    v_before := pg_catalog.to_jsonb(v_old);
    UPDATE public.process_client_budget_services SET effective_to=p_effective_date-1 WHERE id=v_old.id;
  END IF;
  IF p_active THEN
    IF p_quantity IS NULL OR p_quantity <= 0 OR p_unit_price_ht IS NULL OR p_unit_price_ht < 0 THEN
      RAISE EXCEPTION 'Quantité positive et prix unitaire HT positif ou nul obligatoires.' USING errcode='22023';
    END IF;
    INSERT INTO public.process_client_budget_services(
      portefeuille_id,client_id,service_code,billing_frequency,quantity,unit_price_ht,effective_from,created_by
    ) VALUES (v_portefeuille_id,p_client_id,p_service_code,v_frequency,p_quantity,p_unit_price_ht,p_effective_date,auth.uid())
    RETURNING id INTO v_new_id;
    SELECT pg_catalog.to_jsonb(s) INTO v_after FROM public.process_client_budget_services s WHERE s.id=v_new_id;
    v_event := CASE WHEN v_old.id IS NULL THEN 'activated' ELSE 'modified' END;
  ELSE
    IF v_old.id IS NULL THEN RAISE EXCEPTION 'Aucune prestation active à désactiver.' USING errcode='P0002'; END IF;
    v_new_id := v_old.id; v_event := 'deactivated';
  END IF;
  INSERT INTO public.process_client_budget_service_events(
    portefeuille_id,client_id,service_code,event_type,effective_date,before_snapshot,after_snapshot,actor_id
  ) VALUES (v_portefeuille_id,p_client_id,p_service_code,v_event,p_effective_date,v_before,v_after,auth.uid());
  RETURN v_new_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.process_set_client_budget_service(text,text,numeric,numeric,date,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_set_client_budget_service(text,text,numeric,numeric,date,boolean) TO authenticated;

DROP FUNCTION IF EXISTS public.process_client_budget_service_annual(integer);
CREATE OR REPLACE FUNCTION public.process_client_budget_service_annual(p_budget_year integer, p_portefeuille_id text)
RETURNS TABLE(client_id text,service_code text,annual_ht numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE v_portefeuille_id text := p_portefeuille_id; v_start date; v_end date; v_days numeric;
BEGIN
  IF p_budget_year NOT BETWEEN 2000 AND 2200 THEN RAISE EXCEPTION 'Année budgétaire invalide.' USING errcode='22023'; END IF;
  IF v_portefeuille_id IS NULL OR NOT public.process_is_admin(v_portefeuille_id) THEN
    RAISE EXCEPTION 'Consultation budgétaire non autorisée.' USING errcode='42501';
  END IF;
  v_start := make_date(p_budget_year,1,1); v_end := make_date(p_budget_year,12,31);
  v_days := (v_end-v_start+1)::numeric;
  RETURN QUERY
    SELECT s.client_id,s.service_code,
      round(sum(
        s.quantity*s.unit_price_ht*
        CASE WHEN s.billing_frequency='monthly' THEN 12 ELSE 1 END *
        greatest(0,(least(coalesce(s.effective_to,v_end),v_end)-greatest(s.effective_from,v_start)+1))::numeric / v_days
      ),2) AS annual_ht
    FROM public.process_client_budget_services s
    WHERE s.portefeuille_id=v_portefeuille_id
      AND s.effective_from<=v_end AND coalesce(s.effective_to,v_end)>=v_start
    GROUP BY s.client_id,s.service_code
    ORDER BY s.client_id,s.service_code;
END;
$function$;
REVOKE ALL ON FUNCTION public.process_client_budget_service_annual(integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_client_budget_service_annual(integer, text) TO authenticated;


-- 5.3 RPC de rapprochement : même logique métier, search_path durci.
create or replace function public.pilotage_myunisoft_save_reconciliation(
  p_staging_entry_id uuid,
  p_classification text,
  p_invoice_id uuid default null,
  p_client_id text default null,
  p_amount numeric default null,
  p_note text default '',
  p_status text default 'reviewed'
) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, auth
as $$
declare
  v_user uuid := auth.uid();
  v_entry public.process_myunisoft_entries_staging%rowtype;
  v_invoice public.pilotage_invoices%rowtype;
  v_review_id uuid;
  v_action text;
  v_snapshot jsonb;
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_staging_entry_id::text, 0));
  if p_classification not in ('invoice','payment','other','unresolved') then
    raise exception 'Classification invalide.';
  end if;
  if p_status not in ('reviewed','ignored') then raise exception 'Statut invalide.'; end if;
  if p_amount is not null and (p_amount < 0 or p_amount > 999999999999.99) then
    raise exception 'Montant invalide.';
  end if;

  select * into v_entry from public.process_myunisoft_entries_staging
    where id = p_staging_entry_id for share;
  if not found then raise exception 'Écriture MyUnisoft introuvable.'; end if;
  if not public.pilotage_inventory_is_manager(v_entry.portefeuille_id) then
    raise exception 'Droit de rapprochement refusé.';
  end if;

  if p_classification = 'invoice' and p_invoice_id is null then
    raise exception 'Une facture Novacab doit être sélectionnée pour cette classification.';
  end if;
  if p_classification = 'payment' and p_invoice_id is null and p_client_id is null then
    raise exception 'Un client doit être identifié pour rapprocher un règlement.';
  end if;
  if p_invoice_id is not null then
    select * into v_invoice from public.pilotage_invoices
      where id = p_invoice_id and portefeuille_id = v_entry.portefeuille_id;
    if not found then raise exception 'La facture ne relève pas de ce portefeuille.'; end if;
    if p_client_id is not null and p_client_id <> v_invoice.client_id then
      raise exception 'Le client sélectionné ne correspond pas à la facture.';
    end if;
  elsif p_client_id is not null and not exists (
    select 1 from public.clients c where c.id::text = p_client_id and c.portefeuille_id::text = v_entry.portefeuille_id
  ) then
    raise exception 'Le client ne relève pas de ce portefeuille.';
  end if;

  insert into public.process_myunisoft_reconciliation_reviews(
    portefeuille_id, staging_entry_id, society_id, classification, client_id,
    invoice_id, amount, note, status, reviewed_by, reviewed_at, updated_at
  ) values (
    v_entry.portefeuille_id, v_entry.id, v_entry.society_id, p_classification,
    case when p_invoice_id is not null then v_invoice.client_id else p_client_id end,
    p_invoice_id, p_amount, left(coalesce(p_note,''),2000), p_status, v_user, now(), now()
  )
  on conflict (staging_entry_id) do update set
    classification = excluded.classification,
    client_id = excluded.client_id,
    invoice_id = excluded.invoice_id,
    amount = excluded.amount,
    note = excluded.note,
    status = excluded.status,
    reviewed_by = excluded.reviewed_by,
    reviewed_at = excluded.reviewed_at,
    updated_at = excluded.updated_at
  returning id into v_review_id;

  select case when count(*) = 0 then 'created' else 'updated' end into v_action
    from public.process_myunisoft_reconciliation_events where review_id = v_review_id;
  v_snapshot := jsonb_build_object(
    'staging_entry_id', v_entry.id, 'external_entry_id', v_entry.external_entry_id,
    'classification', p_classification, 'invoice_id', p_invoice_id,
    'client_id', case when p_invoice_id is not null then v_invoice.client_id else p_client_id end,
    'amount', p_amount, 'status', p_status, 'note', left(coalesce(p_note,''),2000)
  );
  insert into public.process_myunisoft_reconciliation_events(portefeuille_id, review_id, action, snapshot, created_by)
    values(v_entry.portefeuille_id, v_review_id, v_action, v_snapshot, v_user);

  return v_review_id;
end;
$$;
REVOKE ALL ON FUNCTION public.pilotage_myunisoft_save_reconciliation(uuid,text,uuid,text,numeric,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_myunisoft_save_reconciliation(uuid,text,uuid,text,numeric,text,text) TO authenticated;

DO $$
DECLARE v_priv boolean;
BEGIN
  IF has_table_privilege('authenticated','public.process_client_budgets','TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated conserve TRUNCATE sur process_client_budgets';
  END IF;
  IF has_table_privilege('authenticated','public.process_myunisoft_entries_staging','TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated conserve TRUNCATE sur MyUnisoft staging';
  END IF;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
