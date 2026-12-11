-- Reprises de dossiers : parcours externe et transfert interne, isolés par portefeuille.
create table if not exists public.pilotage_dossier_reprises (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  kind text not null check (kind in ('external','internal')),
  client_id text,
  client_name text not null,
  siren text not null default '',
  details jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','in_progress','completed')),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pilotage_dossier_reprises_portfolio_created_idx
  on public.pilotage_dossier_reprises(portefeuille_id, created_at desc);
alter table public.pilotage_dossier_reprises enable row level security;
drop policy if exists pilotage_dossier_reprises_select on public.pilotage_dossier_reprises;
create policy pilotage_dossier_reprises_select on public.pilotage_dossier_reprises
for select to authenticated using (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_dossier_reprises.portefeuille_id)));
drop policy if exists pilotage_dossier_reprises_insert on public.pilotage_dossier_reprises;
create policy pilotage_dossier_reprises_insert on public.pilotage_dossier_reprises
for insert to authenticated with check (created_by=auth.uid() and updated_by=auth.uid() and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_dossier_reprises.portefeuille_id)));
drop policy if exists pilotage_dossier_reprises_update on public.pilotage_dossier_reprises;
create policy pilotage_dossier_reprises_update on public.pilotage_dossier_reprises
for update to authenticated using (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_dossier_reprises.portefeuille_id)))
with check (updated_by=auth.uid() and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_dossier_reprises.portefeuille_id)));
grant select, insert, update on public.pilotage_dossier_reprises to authenticated;
