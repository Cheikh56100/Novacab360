-- Fin de mission : dossier de clôture et journal append-only, isolés par portefeuille.
create table if not exists public.pilotage_fins_mission (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text,
  client_name text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','in_progress','closed')),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pilotage_fins_mission_portfolio_created_idx on public.pilotage_fins_mission(portefeuille_id,created_at desc);
alter table public.pilotage_fins_mission enable row level security;
drop policy if exists pilotage_fins_mission_select on public.pilotage_fins_mission;
create policy pilotage_fins_mission_select on public.pilotage_fins_mission for select to authenticated using (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_fins_mission.portefeuille_id)));
drop policy if exists pilotage_fins_mission_insert on public.pilotage_fins_mission;
create policy pilotage_fins_mission_insert on public.pilotage_fins_mission for insert to authenticated with check (created_by=auth.uid() and updated_by=auth.uid() and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_fins_mission.portefeuille_id)));
drop policy if exists pilotage_fins_mission_update on public.pilotage_fins_mission;
create policy pilotage_fins_mission_update on public.pilotage_fins_mission for update to authenticated using (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_fins_mission.portefeuille_id))) with check (updated_by=auth.uid() and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_fins_mission.portefeuille_id)));
grant select,insert,update on public.pilotage_fins_mission to authenticated;

create table if not exists public.pilotage_fin_mission_events (
 id uuid primary key default gen_random_uuid(), portefeuille_id text not null,
 fin_mission_id uuid not null references public.pilotage_fins_mission(id) on delete cascade,
 event_type text not null check(event_type in ('created','status_changed','note')),
 description text not null, created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create index if not exists pilotage_fin_mission_events_timeline_idx on public.pilotage_fin_mission_events(portefeuille_id,fin_mission_id,created_at desc);
alter table public.pilotage_fin_mission_events enable row level security;
drop policy if exists pilotage_fin_mission_events_select on public.pilotage_fin_mission_events;
create policy pilotage_fin_mission_events_select on public.pilotage_fin_mission_events for select to authenticated using (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_fin_mission_events.portefeuille_id)));
drop policy if exists pilotage_fin_mission_events_insert on public.pilotage_fin_mission_events;
create policy pilotage_fin_mission_events_insert on public.pilotage_fin_mission_events for insert to authenticated with check (created_by=auth.uid() and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_fin_mission_events.portefeuille_id)));
-- Journal append-only : aucun droit UPDATE/DELETE accordé.
grant select,insert on public.pilotage_fin_mission_events to authenticated;
