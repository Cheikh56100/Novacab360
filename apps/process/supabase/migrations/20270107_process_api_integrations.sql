-- Novacab Process: catalogue de préparation des intégrations API.
-- Aucun secret ou jeton d'accès n'est stocké dans cette table.
begin;

create table if not exists public.process_api_integrations (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  provider_key text not null,
  display_name text not null,
  base_url text not null default '',
  client_identifier text not null default '',
  environment text not null default 'sandbox'
    check (environment in ('sandbox','production','unknown')),
  notes text not null default '',
  status text not null default 'planned'
    check (status in ('planned','testing','configured')),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, provider_key)
);

create index if not exists process_api_integrations_portfolio_idx
  on public.process_api_integrations(portefeuille_id, provider_key);

alter table public.process_api_integrations enable row level security;

drop policy if exists process_api_integrations_select on public.process_api_integrations;
create policy process_api_integrations_select
  on public.process_api_integrations for select to authenticated
  using (public.pilotage_inventory_is_manager(portefeuille_id));

drop policy if exists process_api_integrations_insert on public.process_api_integrations;
create policy process_api_integrations_insert
  on public.process_api_integrations for insert to authenticated
  with check (
    public.pilotage_inventory_is_manager(portefeuille_id)
    and created_by = auth.uid()
  );

drop policy if exists process_api_integrations_update on public.process_api_integrations;
create policy process_api_integrations_update
  on public.process_api_integrations for update to authenticated
  using (public.pilotage_inventory_is_manager(portefeuille_id))
  with check (
    public.pilotage_inventory_is_manager(portefeuille_id)
    and updated_by = auth.uid()
  );

drop policy if exists process_api_integrations_delete on public.process_api_integrations;
create policy process_api_integrations_delete
  on public.process_api_integrations for delete to authenticated
  using (public.pilotage_inventory_is_manager(portefeuille_id));

grant select, insert, update, delete on public.process_api_integrations to authenticated;

commit;
