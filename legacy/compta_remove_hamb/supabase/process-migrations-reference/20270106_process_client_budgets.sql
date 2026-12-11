-- NOVACAB PROCESS 0.6.142 — Import des budgets annuels par dossier client.
-- Les données importées sont isolées dans une table de pilotage et ne modifient pas le référentiel clients.
create table if not exists public.process_client_budgets (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  budget_year integer not null,
  client_name text not null,
  client_id text null,
  cdm text null,
  billing_mode text null,
  invoice_count numeric(10,2) null,
  box_ht numeric(14,2) null,
  bilan_ag_ht numeric(14,2) null,
  payroll_count numeric(10,2) null,
  unit_price_ht numeric(14,2) null,
  payroll_ht numeric(14,2) null,
  accounting_ht numeric(14,2) null,
  bilan_ag_monthly_ht numeric(14,2) null,
  total_accounting_monthly_ht numeric(14,2) null,
  total_monthly_ht numeric(14,2) null,
  annual_payroll_ht numeric(14,2) null,
  annual_accounting_ht numeric(14,2) null,
  annual_total_ht numeric(14,2) null,
  annual_accounting_ttc numeric(14,2) null,
  annual_total_ttc numeric(14,2) null,
  dossier_status text null,
  source_row integer null,
  source_file text not null default '',
  import_batch_id uuid not null,
  imported_by uuid not null references auth.users(id) on delete restrict,
  imported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint process_client_budgets_unique_client unique (portefeuille_id, budget_year, client_name)
);
create index if not exists process_client_budgets_year_idx on public.process_client_budgets(portefeuille_id, budget_year, client_name);
create index if not exists process_client_budgets_client_idx on public.process_client_budgets(portefeuille_id, client_id) where client_id is not null;
alter table public.process_client_budgets enable row level security;
drop policy if exists process_client_budgets_select on public.process_client_budgets;
create policy process_client_budgets_select on public.process_client_budgets for select to authenticated using (public.process_is_admin(portefeuille_id));
drop policy if exists process_client_budgets_insert on public.process_client_budgets;
create policy process_client_budgets_insert on public.process_client_budgets for insert to authenticated with check (imported_by = auth.uid() and public.process_is_admin(portefeuille_id));
drop policy if exists process_client_budgets_update on public.process_client_budgets;
create policy process_client_budgets_update on public.process_client_budgets for update to authenticated using (public.process_is_admin(portefeuille_id)) with check (public.process_is_admin(portefeuille_id));
drop policy if exists process_client_budgets_delete on public.process_client_budgets;
create policy process_client_budgets_delete on public.process_client_budgets for delete to authenticated using (public.process_is_admin(portefeuille_id));
revoke all on public.process_client_budgets from anon;
grant select, insert, update, delete on public.process_client_budgets to authenticated;
notify pgrst, 'reload schema';
