-- Suivi des dépôts de bilans : lecture cabinet, écriture réservée aux administrateurs.
create table if not exists public.pilotage_depots_bilans (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id uuid not null,
  source_key text not null,
  client_id text,
  client_name text not null,
  dossier_number text,
  account_number text,
  closing_date date,
  cdm text,
  collaborator_fr text,
  collaborator_tg text,
  source_row integer,
  source_data jsonb not null default '{}'::jsonb,
  operational_data jsonb not null default '{}'::jsonb,
  imported_from text,
  imported_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pilotage_depots_bilans_source_unique unique (portefeuille_id, source_key)
);
create index if not exists pilotage_depots_bilans_portfolio_closing_idx
  on public.pilotage_depots_bilans(portefeuille_id, closing_date desc);
create index if not exists pilotage_depots_bilans_portfolio_client_idx
  on public.pilotage_depots_bilans(portefeuille_id, client_name);

alter table public.pilotage_depots_bilans enable row level security;
revoke all on public.pilotage_depots_bilans from anon;
grant select, insert, update, delete on public.pilotage_depots_bilans to authenticated;

drop policy if exists pilotage_depots_bilans_select on public.pilotage_depots_bilans;
create policy pilotage_depots_bilans_select on public.pilotage_depots_bilans
for select to authenticated using (
  exists (select 1 from public.team t where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
    and (t.role='super_admin' or t.portefeuille_id=pilotage_depots_bilans.portefeuille_id))
);

drop policy if exists pilotage_depots_bilans_insert_admin on public.pilotage_depots_bilans;
create policy pilotage_depots_bilans_insert_admin on public.pilotage_depots_bilans
for insert to authenticated with check (
  created_by=auth.uid() and updated_by=auth.uid()
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin')
      or coalesce(t.roles::text,'') ~* '(^|[^a-z_])(admin|super_admin)([^a-z_]|$)'))
);

drop policy if exists pilotage_depots_bilans_update_admin on public.pilotage_depots_bilans;
create policy pilotage_depots_bilans_update_admin on public.pilotage_depots_bilans
for update to authenticated using (
  exists (select 1 from public.team t where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin')
      or coalesce(t.roles::text,'') ~* '(^|[^a-z_])(admin|super_admin)([^a-z_]|$)'))
) with check (
  updated_by=auth.uid()
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin')
      or coalesce(t.roles::text,'') ~* '(^|[^a-z_])(admin|super_admin)([^a-z_]|$)'))
);

drop policy if exists pilotage_depots_bilans_delete_admin on public.pilotage_depots_bilans;
create policy pilotage_depots_bilans_delete_admin on public.pilotage_depots_bilans
for delete to authenticated using (
  exists (select 1 from public.team t where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin')
      or coalesce(t.roles::text,'') ~* '(^|[^a-z_])(admin|super_admin)([^a-z_]|$)'))
);
