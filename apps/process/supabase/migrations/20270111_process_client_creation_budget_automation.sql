-- Budget de création client : seules les cinq données de base sont saisies.
begin;

alter table public.ldm_prospects
  add column if not exists bilan_ht numeric(14,2),
  add column if not exists ag_ht numeric(14,2);

grant insert (bilan_ht, ag_ht) on table public.ldm_prospects to authenticated;
grant update (bilan_ht, ag_ht) on table public.ldm_prospects to authenticated;

create or replace function public.pilotage_sync_initial_client_budget(p_prospect_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_prospect public.ldm_prospects%rowtype;
  v_actor public.team%rowtype;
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
  v_year integer := extract(year from now())::integer;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode='42501'; end if;
  select * into v_actor from public.team
   where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif'
   order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode='42501'; end if;
  select * into v_prospect from public.ldm_prospects where id=p_prospect_id;
  if not found then raise exception 'Prospect introuvable'; end if;
  if v_prospect.converted_client_id is null then raise exception 'Le dossier client doit être créé avant la synchronisation du budget'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_prospect.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode='42501';
  end if;

  v_payroll_month := coalesce(v_prospect.payroll_count,0) * coalesce(v_prospect.payroll_unit_price,0);
  v_bilan_ag_year := coalesce(v_prospect.bilan_ht,0) + coalesce(v_prospect.ag_ht,0);
  v_bilan_ag_month := v_bilan_ag_year / 12;
  v_accounting_month := coalesce(v_prospect.accounting_ht,0);
  v_total_accounting_month := v_accounting_month + v_bilan_ag_month;
  v_total_month := v_total_accounting_month + v_payroll_month;
  v_annual_payroll := v_payroll_month * 12;
  v_annual_accounting := v_total_accounting_month * 12;
  v_annual_total := v_annual_accounting + v_annual_payroll;
  v_vat_rate := case
    when lower(coalesce(v_prospect.vat_regime,'')) like '%franchise%' or lower(coalesce(v_prospect.vat_regime,'')) like '%non applicable%' then 0
    else 0.20
  end;

  insert into public.process_client_budgets (
    portefeuille_id, budget_year, client_name, client_id, billing_mode,
    payroll_count, unit_price_ht, payroll_ht, accounting_ht,
    bilan_ag_ht, bilan_ag_monthly_ht, total_accounting_monthly_ht,
    total_monthly_ht, annual_payroll_ht, annual_accounting_ht,
    annual_total_ht, annual_accounting_ttc, annual_total_ttc,
    dossier_status, source_file, import_batch_id, imported_by
  ) values (
    v_prospect.portefeuille_id, v_year, v_prospect.company_name, v_prospect.converted_client_id, 'Mensuel',
    v_prospect.payroll_count, v_prospect.payroll_unit_price, v_payroll_month, v_accounting_month,
    v_bilan_ag_year, v_bilan_ag_month, v_total_accounting_month,
    v_total_month, v_annual_payroll, v_annual_accounting,
    v_annual_total, v_annual_accounting * (1 + v_vat_rate), v_annual_total * (1 + v_vat_rate),
    'Actif', 'Création client Novacab Process', gen_random_uuid(), auth.uid()
  )
  on conflict (portefeuille_id, budget_year, client_name) do update set
    client_id=excluded.client_id, billing_mode=excluded.billing_mode,
    payroll_count=excluded.payroll_count, unit_price_ht=excluded.unit_price_ht,
    payroll_ht=excluded.payroll_ht, accounting_ht=excluded.accounting_ht,
    bilan_ag_ht=excluded.bilan_ag_ht, bilan_ag_monthly_ht=excluded.bilan_ag_monthly_ht,
    total_accounting_monthly_ht=excluded.total_accounting_monthly_ht,
    total_monthly_ht=excluded.total_monthly_ht, annual_payroll_ht=excluded.annual_payroll_ht,
    annual_accounting_ht=excluded.annual_accounting_ht, annual_total_ht=excluded.annual_total_ht,
    annual_accounting_ttc=excluded.annual_accounting_ttc, annual_total_ttc=excluded.annual_total_ttc,
    dossier_status=excluded.dossier_status, updated_at=now();

  return jsonb_build_object('synced',true,'client_id',v_prospect.converted_client_id,'budget_year',v_year,'annual_total_ht',v_annual_total);
end;
$$;

revoke all on function public.pilotage_sync_initial_client_budget(uuid) from public, anon;
grant execute on function public.pilotage_sync_initial_client_budget(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
