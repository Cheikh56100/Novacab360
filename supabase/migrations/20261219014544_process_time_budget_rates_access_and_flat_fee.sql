begin;
alter table public.process_time_budget_rates drop constraint if exists process_time_budget_rates_service_code_check;
alter table public.process_time_budget_rates add constraint process_time_budget_rates_service_code_check
  check (service_code in ('comptabilite','box','paie','bilan','ag_ago','forfait'));
drop policy if exists process_time_budget_rates_select on public.process_time_budget_rates;
create policy process_time_budget_rates_select on public.process_time_budget_rates for select to authenticated
using (
  public.process_is_admin(portefeuille_id)
  or exists (
    select 1 from public.team t
    where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=process_time_budget_rates.portefeuille_id
      and lower(coalesce(t.statut,'actif'))='actif'
  )
);
notify pgrst,'reload schema';
commit;
