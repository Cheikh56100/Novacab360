-- Suivi opérationnel des missions : fiche, tâches et journal append-only.
create table if not exists public.pilotage_missions (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  client_name text not null,
  title text not null,
  mission_type text not null default 'accounting' check (mission_type in ('accounting','social','tax','legal','advisory','other')),
  status text not null default 'planned' check (status in ('planned','in_progress','blocked','completed')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  start_date date,
  due_date date,
  details jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists pilotage_missions_portfolio_due_idx
  on public.pilotage_missions(portefeuille_id,due_date) where deleted_at is null;
create index if not exists pilotage_missions_client_idx
  on public.pilotage_missions(portefeuille_id,client_id,updated_at desc);

alter table public.pilotage_missions enable row level security;
drop policy if exists pilotage_missions_select on public.pilotage_missions;
create policy pilotage_missions_select on public.pilotage_missions for select to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_missions.portefeuille_id)));
drop policy if exists pilotage_missions_insert on public.pilotage_missions;
create policy pilotage_missions_insert on public.pilotage_missions for insert to authenticated
with check (created_by=auth.uid() and updated_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_missions.portefeuille_id)));
drop policy if exists pilotage_missions_update on public.pilotage_missions;
create policy pilotage_missions_update on public.pilotage_missions for update to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_missions.portefeuille_id)))
with check (updated_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_missions.portefeuille_id)));
grant select,insert,update on public.pilotage_missions to authenticated;

create table if not exists public.pilotage_mission_events (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  mission_id uuid not null references public.pilotage_missions(id) on delete restrict,
  event_type text not null check(event_type in ('created','updated','status_changed','task_updated','archived')),
  description text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists pilotage_mission_events_timeline_idx
  on public.pilotage_mission_events(portefeuille_id,mission_id,created_at desc);
alter table public.pilotage_mission_events enable row level security;
drop policy if exists pilotage_mission_events_select on public.pilotage_mission_events;
create policy pilotage_mission_events_select on public.pilotage_mission_events for select to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_mission_events.portefeuille_id)));
drop policy if exists pilotage_mission_events_insert on public.pilotage_mission_events;
create policy pilotage_mission_events_insert on public.pilotage_mission_events for insert to authenticated
with check (created_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_mission_events.portefeuille_id)));
-- Journal en écriture seule : pas de droit UPDATE/DELETE.
grant select,insert on public.pilotage_mission_events to authenticated;

create or replace function public.pilotage_missions_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists pilotage_missions_touch_updated_at on public.pilotage_missions;
create trigger pilotage_missions_touch_updated_at
before update on public.pilotage_missions
for each row execute function public.pilotage_missions_touch_updated_at();
