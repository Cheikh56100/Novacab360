-- Novacab Process - connecteur MyUnisoft sécurisé et zone de prévalidation.
-- Les identifiants chiffrés ne sont jamais accessibles au rôle authenticated.
begin;

create table if not exists public.process_myunisoft_connections (
  portefeuille_id text primary key,
  encrypted_credentials text not null,
  encryption_iv text not null,
  credential_fingerprint text not null,
  connected boolean not null default true,
  last_test_at timestamptz,
  last_test_status text not null default 'pending' check (last_test_status in ('pending','ok','error')),
  last_test_message text not null default '',
  last_request_id text not null default '',
  configured_by uuid references auth.users(id),
  configured_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.process_myunisoft_sync_runs (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  society_id text,
  society_name text not null default '',
  run_type text not null check (run_type in ('connection_test','entries_preview','entries_import')),
  status text not null check (status in ('running','success','partial','error')),
  records_received integer not null default 0,
  records_inserted integer not null default 0,
  request_id text not null default '',
  message text not null default '',
  details jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_by uuid references auth.users(id)
);
create index if not exists process_myunisoft_sync_runs_portfolio_idx
  on public.process_myunisoft_sync_runs(portefeuille_id, started_at desc);

create table if not exists public.process_myunisoft_entries_staging (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  society_id text not null,
  external_entry_id text not null,
  entry_date date,
  piece_date date,
  journal_code text not null default '',
  journal_label text not null default '',
  entry_type text not null default '',
  raw_entry jsonb not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_sync_run_id uuid references public.process_myunisoft_sync_runs(id),
  unique(portefeuille_id, society_id, external_entry_id)
);
create index if not exists process_myunisoft_entries_staging_date_idx
  on public.process_myunisoft_entries_staging(portefeuille_id, society_id, entry_date desc);

alter table public.process_myunisoft_connections enable row level security;
alter table public.process_myunisoft_sync_runs enable row level security;
alter table public.process_myunisoft_entries_staging enable row level security;

-- Les identifiants chiffrés restent strictement réservés au service role.
revoke all on public.process_myunisoft_connections from anon, authenticated;
grant all on public.process_myunisoft_connections to service_role;

drop policy if exists process_myunisoft_runs_read on public.process_myunisoft_sync_runs;
create policy process_myunisoft_runs_read on public.process_myunisoft_sync_runs
  for select to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id));
revoke all on public.process_myunisoft_sync_runs from anon;
grant select on public.process_myunisoft_sync_runs to authenticated;
grant all on public.process_myunisoft_sync_runs to service_role;

drop policy if exists process_myunisoft_entries_read on public.process_myunisoft_entries_staging;
create policy process_myunisoft_entries_read on public.process_myunisoft_entries_staging
  for select to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id));
revoke all on public.process_myunisoft_entries_staging from anon;
grant select on public.process_myunisoft_entries_staging to authenticated;
grant all on public.process_myunisoft_entries_staging to service_role;

commit;
