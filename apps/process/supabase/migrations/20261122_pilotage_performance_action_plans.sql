-- NOVACAB PROCESS 0.6.194 — cockpit Pilotage & Performance et plans d'action
begin;

create table if not exists public.pilotage_action_plans (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text null,
  source_kpi text not null default 'manual',
  title text not null,
  description text not null default '',
  priority text not null default 'normale' check (priority in ('basse','normale','haute','urgente')),
  status text not null default 'a_traiter' check (status in ('a_traiter','en_cours','en_attente','termine','annulee')),
  assigned_to text null,
  due_at date null,
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pilotage_action_plans_portfolio_status_idx
  on public.pilotage_action_plans(portefeuille_id,status,due_at);
create index if not exists pilotage_action_plans_assignee_idx
  on public.pilotage_action_plans(portefeuille_id,assigned_to,status);
alter table public.pilotage_action_plans enable row level security;

drop policy if exists pilotage_action_plans_select on public.pilotage_action_plans;
create policy pilotage_action_plans_select on public.pilotage_action_plans
for select to authenticated using (
  exists (select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and (t.role='super_admin' or t.portefeuille_id::text=pilotage_action_plans.portefeuille_id))
  and (
    public.process_is_admin(portefeuille_id)
    or created_by=auth.uid()
    or exists(select 1 from public.team t where t.auth_user_id=auth.uid() and t.id::text=pilotage_action_plans.assigned_to)
  )
);
drop policy if exists pilotage_action_plans_insert on public.pilotage_action_plans;
create policy pilotage_action_plans_insert on public.pilotage_action_plans
for insert to authenticated with check (
  created_by=auth.uid() and updated_by=auth.uid()
  and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and (t.role='super_admin' or t.portefeuille_id::text=pilotage_action_plans.portefeuille_id))
);
drop policy if exists pilotage_action_plans_update on public.pilotage_action_plans;
create policy pilotage_action_plans_update on public.pilotage_action_plans
for update to authenticated using (
  public.process_is_admin(portefeuille_id) or created_by=auth.uid()
  or exists(select 1 from public.team t where t.auth_user_id=auth.uid() and t.id::text=pilotage_action_plans.assigned_to)
) with check (
  updated_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and (t.role='super_admin' or t.portefeuille_id::text=pilotage_action_plans.portefeuille_id))
);
grant select,insert,update on public.pilotage_action_plans to authenticated;

create table if not exists public.pilotage_action_events (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  action_id uuid not null references public.pilotage_action_plans(id) on delete cascade,
  event_type text not null,
  description text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists pilotage_action_events_timeline_idx
  on public.pilotage_action_events(portefeuille_id,action_id,created_at desc);
alter table public.pilotage_action_events enable row level security;
drop policy if exists pilotage_action_events_select on public.pilotage_action_events;
create policy pilotage_action_events_select on public.pilotage_action_events
for select to authenticated using (
  exists(select 1 from public.pilotage_action_plans a where a.id=action_id)
);
drop policy if exists pilotage_action_events_insert on public.pilotage_action_events;
create policy pilotage_action_events_insert on public.pilotage_action_events
for insert to authenticated with check (
  created_by=auth.uid()
  and exists(select 1 from public.pilotage_action_plans a
    where a.id=action_id and a.portefeuille_id=pilotage_action_events.portefeuille_id)
);
grant select,insert on public.pilotage_action_events to authenticated;

commit;
