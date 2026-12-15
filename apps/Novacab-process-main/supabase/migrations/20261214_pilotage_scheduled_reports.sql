-- Programmation et journal des rapports. Tables propres à Pilotage ; aucune table Novacab partagée n'est modifiée.
create table if not exists public.pilotage_report_schedules (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  name text not null check (length(trim(name)) between 2 and 120),
  report_kind text not null check (report_kind in ('cabinet','client','collaborateur','portefeuille')),
  frequency text not null check (frequency in ('monthly','quarterly','yearly')),
  scope_value text,
  include_details boolean not null default true,
  next_run_date date not null,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.pilotage_report_runs (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid references public.pilotage_report_schedules(id) on delete set null,
  portefeuille_id text not null,
  schedule_name text not null,
  report_kind text not null,
  period_start date not null,
  period_end date not null,
  metrics jsonb not null default '{}'::jsonb,
  generated_by uuid not null references auth.users(id),
  generated_at timestamptz not null default now()
);
create index if not exists pilotage_report_schedules_due_idx on public.pilotage_report_schedules(portefeuille_id,is_active,next_run_date);
create index if not exists pilotage_report_runs_portfolio_idx on public.pilotage_report_runs(portefeuille_id,generated_at desc);

create or replace function public.pilotage_current_portfolio_id()
returns text language sql security definer stable set search_path=public as $$
  select tm.portefeuille_id from public.team tm
  where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif'
  order by case when tm.role='super_admin' then 0 else 1 end, tm.id limit 1;
$$;
revoke all on function public.pilotage_current_portfolio_id() from public;
grant execute on function public.pilotage_current_portfolio_id() to authenticated;

alter table public.pilotage_report_schedules enable row level security;
alter table public.pilotage_report_runs enable row level security;
drop policy if exists pilotage_report_schedules_select on public.pilotage_report_schedules;
create policy pilotage_report_schedules_select on public.pilotage_report_schedules for select to authenticated
using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=pilotage_report_schedules.portefeuille_id)));
drop policy if exists pilotage_report_schedules_insert on public.pilotage_report_schedules;
create policy pilotage_report_schedules_insert on public.pilotage_report_schedules for insert to authenticated
with check (created_by=auth.uid() and portefeuille_id=public.pilotage_current_portfolio_id());
drop policy if exists pilotage_report_schedules_update on public.pilotage_report_schedules;
create policy pilotage_report_schedules_update on public.pilotage_report_schedules for update to authenticated
using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=pilotage_report_schedules.portefeuille_id)))
with check (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=pilotage_report_schedules.portefeuille_id)));
drop policy if exists pilotage_report_schedules_delete on public.pilotage_report_schedules;
create policy pilotage_report_schedules_delete on public.pilotage_report_schedules for delete to authenticated
using (created_by=auth.uid());
drop policy if exists pilotage_report_runs_select on public.pilotage_report_runs;
create policy pilotage_report_runs_select on public.pilotage_report_runs for select to authenticated
using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=pilotage_report_runs.portefeuille_id)));
drop policy if exists pilotage_report_runs_insert on public.pilotage_report_runs;
create policy pilotage_report_runs_insert on public.pilotage_report_runs for insert to authenticated
with check (generated_by=auth.uid() and portefeuille_id=public.pilotage_current_portfolio_id());
grant select,insert,update,delete on public.pilotage_report_schedules to authenticated;
grant select,insert on public.pilotage_report_runs to authenticated;
