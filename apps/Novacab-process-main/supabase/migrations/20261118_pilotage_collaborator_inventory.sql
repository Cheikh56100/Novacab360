-- v0.6.94 — registre des équipements confiés aux collaborateurs
begin;
create table if not exists public.pilotage_collaborator_inventory (
 id uuid primary key default gen_random_uuid(),
 portefeuille_id text not null,
 collaborator_id text not null,
 collaborator_name text not null,
 category text not null default 'Autre',
 label text not null,
 serial_number text,
 quantity integer not null default 1 check (quantity > 0),
 handover_date date,
 handover_condition text not null default 'good' check (handover_condition in ('new','good','used')),
 handover_notes text,
 status text not null default 'assigned' check (status in ('assigned','returned','to_check','missing')),
 return_date date,
 return_condition text check (return_condition is null or return_condition in ('good','used','damaged','missing')),
 return_notes text,
 created_by uuid references auth.users(id),
 updated_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists pilotage_inventory_portfolio_collaborator_idx on public.pilotage_collaborator_inventory(portefeuille_id,collaborator_id);
create index if not exists pilotage_inventory_portfolio_status_idx on public.pilotage_collaborator_inventory(portefeuille_id,status);
alter table public.pilotage_collaborator_inventory enable row level security;
create or replace function public.pilotage_inventory_is_manager(p_portefeuille_id text)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.team t where t.auth_user_id=auth.uid() and t.portefeuille_id::text=p_portefeuille_id and lower(coalesce(t.statut,'actif'))='actif' and (lower(regexp_replace(trim(coalesce(t.role::text,'')),'[ -]+','_','g')) in ('admin','super_admin','expert','directeur_mission','directeur_de_mission') or exists(select 1 from jsonb_array_elements_text(case when jsonb_typeof(to_jsonb(t.roles))='array' then to_jsonb(t.roles) else '[]'::jsonb end) x(role_name) where lower(regexp_replace(trim(x.role_name),'[ -]+','_','g')) in ('admin','super_admin','expert','directeur_mission','directeur_de_mission'))));
$$;
revoke all on function public.pilotage_inventory_is_manager(text) from public,anon;
grant execute on function public.pilotage_inventory_is_manager(text) to authenticated;
drop policy if exists pilotage_inventory_select on public.pilotage_collaborator_inventory;
create policy pilotage_inventory_select on public.pilotage_collaborator_inventory for select to authenticated using (
 public.pilotage_inventory_is_manager(portefeuille_id) or exists(select 1 from public.team t where t.auth_user_id=auth.uid() and t.id::text=collaborator_id and t.portefeuille_id::text=pilotage_collaborator_inventory.portefeuille_id and lower(coalesce(t.statut,'actif'))='actif')
);
drop policy if exists pilotage_inventory_insert on public.pilotage_collaborator_inventory;
create policy pilotage_inventory_insert on public.pilotage_collaborator_inventory for insert to authenticated with check (public.pilotage_inventory_is_manager(portefeuille_id) and created_by=auth.uid());
drop policy if exists pilotage_inventory_update on public.pilotage_collaborator_inventory;
create policy pilotage_inventory_update on public.pilotage_collaborator_inventory for update to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id)) with check (public.pilotage_inventory_is_manager(portefeuille_id) and updated_by=auth.uid());
drop policy if exists pilotage_inventory_delete on public.pilotage_collaborator_inventory;
create policy pilotage_inventory_delete on public.pilotage_collaborator_inventory for delete to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id));

create table if not exists public.pilotage_collaborator_inventory_events (
 id uuid primary key default gen_random_uuid(),
 portefeuille_id text not null,
 inventory_id uuid not null references public.pilotage_collaborator_inventory(id) on delete cascade,
 event_type text not null check (event_type in ('item_created','item_updated')),
 description text not null,
 snapshot jsonb not null default '{}'::jsonb,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
create index if not exists pilotage_inventory_events_parent_idx on public.pilotage_collaborator_inventory_events(portefeuille_id,inventory_id,created_at);
alter table public.pilotage_collaborator_inventory_events enable row level security;
drop policy if exists pilotage_inventory_events_select on public.pilotage_collaborator_inventory_events;
create policy pilotage_inventory_events_select on public.pilotage_collaborator_inventory_events for select to authenticated using (
 public.pilotage_inventory_is_manager(portefeuille_id) or exists(select 1 from public.pilotage_collaborator_inventory i join public.team t on t.id::text=i.collaborator_id where i.id=inventory_id and t.auth_user_id=auth.uid() and t.portefeuille_id::text=pilotage_collaborator_inventory_events.portefeuille_id and lower(coalesce(t.statut,'actif'))='actif')
);
drop policy if exists pilotage_inventory_events_insert on public.pilotage_collaborator_inventory_events;
create policy pilotage_inventory_events_insert on public.pilotage_collaborator_inventory_events for insert to authenticated with check (public.pilotage_inventory_is_manager(portefeuille_id) and created_by=auth.uid() and exists(select 1 from public.pilotage_collaborator_inventory i where i.id=inventory_id and i.portefeuille_id=pilotage_collaborator_inventory_events.portefeuille_id));

create or replace function public.pilotage_inventory_touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
drop trigger if exists pilotage_inventory_touch_updated_at on public.pilotage_collaborator_inventory;
create trigger pilotage_inventory_touch_updated_at before update on public.pilotage_collaborator_inventory for each row execute function public.pilotage_inventory_touch_updated_at();
commit;
