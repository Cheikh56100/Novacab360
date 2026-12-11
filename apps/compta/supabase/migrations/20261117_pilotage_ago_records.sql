-- Reprise du suivi AGE / AGO de Novacab dans Novacab Process.
-- Les données sources restent intactes dans Novacab ; Process conserve sa propre copie opérationnelle.
begin;

create table if not exists public.pilotage_ago_records (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  client_name text not null,
  exercise_year integer not null check (exercise_year between 1900 and 2200),
  record jsonb not null default '{}'::jsonb,
  source text not null default 'novacab',
  created_by uuid not null default auth.uid(),
  updated_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, exercise_year)
);

create index if not exists pilotage_ago_records_portfolio_year_idx
  on public.pilotage_ago_records(portefeuille_id, exercise_year desc);

alter table public.pilotage_ago_records enable row level security;
drop policy if exists pilotage_ago_records_select on public.pilotage_ago_records;
create policy pilotage_ago_records_select on public.pilotage_ago_records
  for select to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists pilotage_ago_records_insert on public.pilotage_ago_records;
create policy pilotage_ago_records_insert on public.pilotage_ago_records
  for insert to authenticated
  with check (
    created_by = auth.uid() and updated_by = auth.uid()
    and public.pilotage_can_access_client_id(portefeuille_id, client_id)
  );
drop policy if exists pilotage_ago_records_update on public.pilotage_ago_records;
create policy pilotage_ago_records_update on public.pilotage_ago_records
  for update to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
  with check (updated_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));

grant select, insert, update on public.pilotage_ago_records to authenticated;

commit;
