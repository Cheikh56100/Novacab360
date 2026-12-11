-- Maintien de mission : stockage isolé, sans modification des tables partagées.
create table if not exists public.pilotage_maintien_missions (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  exercice integer not null check (exercice between 2000 and 2200),
  answers jsonb not null default '{}'::jsonb,
  comment text not null default '',
  decision text not null check (decision in ('maintain','stop')),
  decided_by uuid not null,
  decided_at timestamptz not null default now(),
  updated_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, client_id, exercice)
);
alter table public.pilotage_maintien_missions enable row level security;

drop policy if exists pilotage_maintien_select on public.pilotage_maintien_missions;
create policy pilotage_maintien_select on public.pilotage_maintien_missions
for select to authenticated using (
  exists (select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut,'actif') = 'actif'
      and (t.role = 'super_admin' or t.portefeuille_id = pilotage_maintien_missions.portefeuille_id))
);
drop policy if exists pilotage_maintien_insert on public.pilotage_maintien_missions;
create policy pilotage_maintien_insert on public.pilotage_maintien_missions
for insert to authenticated with check (
  decided_by = auth.uid() and updated_by = auth.uid()
  and exists (select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut,'actif') = 'actif'
      and (t.role = 'super_admin' or t.portefeuille_id = pilotage_maintien_missions.portefeuille_id))
);
drop policy if exists pilotage_maintien_update on public.pilotage_maintien_missions;
create policy pilotage_maintien_update on public.pilotage_maintien_missions
for update to authenticated using (
  exists (select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut,'actif') = 'actif'
      and (t.role = 'super_admin' or t.portefeuille_id = pilotage_maintien_missions.portefeuille_id))
) with check (
  decided_by = auth.uid() and updated_by = auth.uid()
  and exists (select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut,'actif') = 'actif'
      and (t.role = 'super_admin' or t.portefeuille_id = pilotage_maintien_missions.portefeuille_id))
);
grant select, insert, update on public.pilotage_maintien_missions to authenticated;
