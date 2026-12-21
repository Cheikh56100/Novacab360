begin;
create table if not exists public.process_time_budget_rates (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null references public.portefeuilles(id) on delete cascade,
  budget_year integer not null check (budget_year between 2000 and 2200),
  service_code text not null check (service_code in ('comptabilite','box','paie','bilan','ag_ago')),
  hourly_rate_ht numeric(12,2) not null check (hourly_rate_ht > 0),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(portefeuille_id,budget_year,service_code)
);
create index if not exists process_time_budget_rates_portfolio_year_idx
  on public.process_time_budget_rates(portefeuille_id,budget_year);
alter table public.process_time_budget_rates enable row level security;
drop policy if exists process_time_budget_rates_select on public.process_time_budget_rates;
create policy process_time_budget_rates_select on public.process_time_budget_rates for select to authenticated
using (public.process_is_admin(portefeuille_id));
drop policy if exists process_time_budget_rates_insert on public.process_time_budget_rates;
create policy process_time_budget_rates_insert on public.process_time_budget_rates for insert to authenticated
with check (created_by=(select auth.uid()) and public.process_is_admin(portefeuille_id));
drop policy if exists process_time_budget_rates_update on public.process_time_budget_rates;
create policy process_time_budget_rates_update on public.process_time_budget_rates for update to authenticated
using (public.process_is_admin(portefeuille_id)) with check (public.process_is_admin(portefeuille_id));
drop policy if exists process_time_budget_rates_delete on public.process_time_budget_rates;
create policy process_time_budget_rates_delete on public.process_time_budget_rates for delete to authenticated
using (public.process_is_admin(portefeuille_id));
revoke all on public.process_time_budget_rates from anon;
grant select,insert,update,delete on public.process_time_budget_rates to authenticated;
notify pgrst,'reload schema';
commit;
