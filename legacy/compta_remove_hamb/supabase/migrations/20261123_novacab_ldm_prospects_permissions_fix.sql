-- Correctif Novacab : droits de lecture et d'ecriture des dossiers en preparation.
-- Compatible avec les deux applications partageant public.ldm_prospects.
-- Les champs de decision/conversion restent proteges et ne sont pas accordes au navigateur.
begin;

grant usage on schema public to authenticated;
grant select on table public.ldm_prospects to authenticated;
-- Les insertions et mises a jour sont accordees au niveau colonne afin de conserver
-- la protection des champs de validation et de conversion gerees par les RPC.
revoke insert, update on table public.ldm_prospects from authenticated;

grant insert (
  portefeuille_id, company_name, contact_name, email, phone,
  address, postal_code, city, siren, siret,
  activity, legal_form, vat_regime, leaders, trade_name, naf_code,
  workforce_band, administrative_status, address_extra, country,
  payroll_count, payroll_unit_price, payroll_ht, accounting_ht,
  bilan_ag_monthly_ht, total_accounting_monthly_ht,
  total_payroll_accounting_monthly_ht, annual_payroll_ht,
  annual_accounting_ht, annual_payroll_accounting_ht,
  annual_accounting_ttc, annual_payroll_accounting_ttc,
  company_creation_date, first_fiscal_year_end, first_fiscal_year_type,
  software, team_assignment, notes, updated_at, created_by_user_id
) on table public.ldm_prospects to authenticated;

grant update (
  company_name, contact_name, email, phone,
  address, postal_code, city, siren, siret,
  activity, legal_form, vat_regime, leaders, trade_name, naf_code,
  workforce_band, administrative_status, address_extra, country,
  payroll_count, payroll_unit_price, payroll_ht, accounting_ht,
  bilan_ag_monthly_ht, total_accounting_monthly_ht,
  total_payroll_accounting_monthly_ht, annual_payroll_ht,
  annual_accounting_ht, annual_payroll_accounting_ht,
  annual_accounting_ttc, annual_payroll_accounting_ttc,
  company_creation_date, first_fiscal_year_end, first_fiscal_year_type,
  software, team_assignment, notes, updated_at
) on table public.ldm_prospects to authenticated;

alter table public.ldm_prospects enable row level security;

drop policy if exists novacab_ldm_prospects_select on public.ldm_prospects;
create policy novacab_ldm_prospects_select
  on public.ldm_prospects for select to authenticated
  using (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille());

drop policy if exists novacab_ldm_prospects_insert on public.ldm_prospects;
create policy novacab_ldm_prospects_insert
  on public.ldm_prospects for insert to authenticated
  with check (
    created_by_user_id = auth.uid()
    and (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille())
  );

drop policy if exists novacab_ldm_prospects_update on public.ldm_prospects;
create policy novacab_ldm_prospects_update
  on public.ldm_prospects for update to authenticated
  using (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille())
  with check (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille());

notify pgrst, 'reload schema';
commit;
