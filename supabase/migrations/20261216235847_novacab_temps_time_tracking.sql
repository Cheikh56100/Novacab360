-- NOVACAB Temps: saisies personnelles, absences et validation hebdomadaire.
create table if not exists public.novacab_time_entries (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_date date not null,
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  client_name text not null default '' check (length(client_name) <= 240),
  dossier_name text not null default '' check (length(dossier_name) <= 240),
  mission_name text not null default '' check (length(mission_name) <= 240),
  description text not null check (length(btrim(description)) between 1 and 2000),
  is_billable boolean not null default true,
  source text not null default 'manual' check (source in ('manual','timer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.novacab_time_absences (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  absence_date date not null,
  absence_type text not null check (absence_type in ('conges_payes','rtt','maladie','absence_exceptionnelle','jour_ferie','recuperation','autre')),
  duration_minutes integer not null check (duration_minutes between 1 and 420),
  note text not null default '' check (length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.novacab_time_week_validations (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null,
  worked_minutes integer not null default 0 check (worked_minutes >= 0),
  expected_minutes integer not null default 0 check (expected_minutes >= 0),
  is_complete boolean not null default false,
  validated_at timestamptz not null default now(),
  unique (owner_id, week_start)
);
create index if not exists novacab_time_entries_owner_date_idx on public.novacab_time_entries(owner_id, entry_date);
create index if not exists novacab_time_absences_owner_date_idx on public.novacab_time_absences(owner_id, absence_date);
create index if not exists novacab_time_validations_owner_week_idx on public.novacab_time_week_validations(owner_id, week_start desc);
alter table public.novacab_time_entries enable row level security;
alter table public.novacab_time_absences enable row level security;
alter table public.novacab_time_week_validations enable row level security;

create policy novacab_time_entries_own_select on public.novacab_time_entries for select to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_entries.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_entries_own_insert on public.novacab_time_entries for insert to authenticated with check (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_entries.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_entries_own_update on public.novacab_time_entries for update to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_entries.portefeuille_id and tm.statut in ('actif','active'))
) with check (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_entries.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_entries_own_delete on public.novacab_time_entries for delete to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_entries.portefeuille_id and tm.statut in ('actif','active'))
);

create policy novacab_time_absences_own_select on public.novacab_time_absences for select to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_absences.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_absences_own_insert on public.novacab_time_absences for insert to authenticated with check (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_absences.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_absences_own_update on public.novacab_time_absences for update to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_absences.portefeuille_id and tm.statut in ('actif','active'))
) with check (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_absences.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_absences_own_delete on public.novacab_time_absences for delete to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_absences.portefeuille_id and tm.statut in ('actif','active'))
);

create policy novacab_time_week_validations_own_select on public.novacab_time_week_validations for select to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_week_validations.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_week_validations_own_insert on public.novacab_time_week_validations for insert to authenticated with check (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_week_validations.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_week_validations_own_update on public.novacab_time_week_validations for update to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_week_validations.portefeuille_id and tm.statut in ('actif','active'))
) with check (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_week_validations.portefeuille_id and tm.statut in ('actif','active'))
);
create policy novacab_time_week_validations_own_delete on public.novacab_time_week_validations for delete to authenticated using (
 owner_id=(select auth.uid()) and private.novacab_has_software_access('novacab-temps')
 and exists(select 1 from public.team tm where tm.auth_user_id=(select auth.uid()) and tm.portefeuille_id=novacab_time_week_validations.portefeuille_id and tm.statut in ('actif','active'))
);

revoke all on public.novacab_time_entries, public.novacab_time_absences, public.novacab_time_week_validations from public, anon, authenticated;
grant select, insert, update, delete on public.novacab_time_entries, public.novacab_time_absences, public.novacab_time_week_validations to authenticated;

insert into public.novacab_platform_families (slug,label,description,icon,sort_order,is_active)
values ('organisation','Organisation du cabinet','Temps de travail, activités et suivi individuel.','clock',90,true)
on conflict (slug) do update set label=excluded.label,description=excluded.description,icon=excluded.icon,is_active=true,updated_at=now();
insert into public.novacab_platform_software (slug,family_slug,label,description,icon,launch_path,lifecycle_status,sort_order,is_active)
values ('novacab-temps','organisation','NOVACAB Temps','Saisie personnelle des temps, suivi des 35 heures, absences et validation hebdomadaire par le collaborateur.','clock','/temps/','available',90,true)
on conflict (slug) do update set family_slug=excluded.family_slug,label=excluded.label,description=excluded.description,icon=excluded.icon,launch_path=excluded.launch_path,lifecycle_status='available',is_active=true,updated_at=now();
