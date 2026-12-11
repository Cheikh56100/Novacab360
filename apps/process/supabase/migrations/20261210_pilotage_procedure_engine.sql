-- Moteur générique de procédures Novacab Process.
-- Migration additive : ne modifie aucune table Novacab partagée et ne supprime aucune donnée.

create table if not exists public.pilotage_procedure_templates (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  code text not null,
  name text not null,
  description text not null default '',
  category text not null default 'general',
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, code)
);

create table if not exists public.pilotage_procedure_template_steps (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.pilotage_procedure_templates(id) on delete cascade,
  title text not null,
  description text not null default '',
  position integer not null default 0,
  is_required boolean not null default true,
  weight numeric(8,2) not null default 1 check (weight > 0),
  default_due_days integer check (default_due_days is null or default_due_days >= 0),
  created_at timestamptz not null default now(),
  unique (template_id, position)
);

create table if not exists public.pilotage_procedures (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  template_id uuid references public.pilotage_procedure_templates(id) on delete set null,
  client_id text,
  client_name text not null,
  title text not null,
  category text not null default 'general',
  status text not null default 'in_progress' check (status in ('draft','in_progress','blocked','completed','cancelled','archived')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  owner_user_id uuid references auth.users(id),
  started_at date not null default current_date,
  due_date date,
  completed_at timestamptz,
  notes text not null default '',
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pilotage_procedure_steps (
  id uuid primary key default gen_random_uuid(),
  procedure_id uuid not null references public.pilotage_procedures(id) on delete cascade,
  source_template_step_id uuid references public.pilotage_procedure_template_steps(id) on delete set null,
  title text not null,
  description text not null default '',
  position integer not null default 0,
  is_required boolean not null default true,
  weight numeric(8,2) not null default 1 check (weight > 0),
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','completed','not_applicable')),
  owner_user_id uuid references auth.users(id),
  due_date date,
  completed_at timestamptz,
  evidence_path text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (procedure_id, position)
);

create table if not exists public.pilotage_procedure_events (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  procedure_id uuid not null references public.pilotage_procedures(id) on delete cascade,
  step_id uuid references public.pilotage_procedure_steps(id) on delete set null,
  event_type text not null,
  description text not null,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists pilotage_procedures_portfolio_status_idx on public.pilotage_procedures(portefeuille_id,status,due_date);
create index if not exists pilotage_procedures_client_idx on public.pilotage_procedures(client_id);
create index if not exists pilotage_procedure_steps_procedure_idx on public.pilotage_procedure_steps(procedure_id,position);
create index if not exists pilotage_procedure_events_procedure_idx on public.pilotage_procedure_events(procedure_id,created_at desc);

-- Updated_at cohérent sans dépendre d'une fonction globale déjà présente.
create or replace function public.pilotage_procedure_touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists pilotage_procedure_templates_touch on public.pilotage_procedure_templates;
create trigger pilotage_procedure_templates_touch before update on public.pilotage_procedure_templates for each row execute function public.pilotage_procedure_touch_updated_at();
drop trigger if exists pilotage_procedures_touch on public.pilotage_procedures;
create trigger pilotage_procedures_touch before update on public.pilotage_procedures for each row execute function public.pilotage_procedure_touch_updated_at();
drop trigger if exists pilotage_procedure_steps_touch on public.pilotage_procedure_steps;
create trigger pilotage_procedure_steps_touch before update on public.pilotage_procedure_steps for each row execute function public.pilotage_procedure_touch_updated_at();

-- RLS : portefeuille issu de la ligne team de l'utilisateur connecté.
do $$
declare t text;
begin
  foreach t in array array['pilotage_procedure_templates','pilotage_procedures','pilotage_procedure_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,''actif'')=''actif'' and (tm.role=''super_admin'' or tm.portefeuille_id=%I.portefeuille_id)))', t || '_select', t, t);
  end loop;
end $$;

alter table public.pilotage_procedure_template_steps enable row level security;
alter table public.pilotage_procedure_steps enable row level security;

drop policy if exists pilotage_procedure_template_steps_select on public.pilotage_procedure_template_steps;
create policy pilotage_procedure_template_steps_select on public.pilotage_procedure_template_steps for select to authenticated using (exists (select 1 from public.pilotage_procedure_templates p cross join public.team tm where p.id=template_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));
drop policy if exists pilotage_procedure_steps_select on public.pilotage_procedure_steps;
create policy pilotage_procedure_steps_select on public.pilotage_procedure_steps for select to authenticated using (exists (select 1 from public.pilotage_procedures p cross join public.team tm where p.id=procedure_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));


-- Étapes de modèles : droits hérités du portefeuille du modèle.
drop policy if exists pilotage_procedure_template_steps_insert on public.pilotage_procedure_template_steps;
create policy pilotage_procedure_template_steps_insert on public.pilotage_procedure_template_steps for insert to authenticated with check (exists (select 1 from public.pilotage_procedure_templates p cross join public.team tm where p.id=template_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));
drop policy if exists pilotage_procedure_template_steps_update on public.pilotage_procedure_template_steps;
create policy pilotage_procedure_template_steps_update on public.pilotage_procedure_template_steps for update to authenticated using (exists (select 1 from public.pilotage_procedure_templates p cross join public.team tm where p.id=template_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id))) with check (exists (select 1 from public.pilotage_procedure_templates p cross join public.team tm where p.id=template_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

-- Étapes d'une procédure : droits hérités du portefeuille de la procédure.
drop policy if exists pilotage_procedure_steps_insert on public.pilotage_procedure_steps;
create policy pilotage_procedure_steps_insert on public.pilotage_procedure_steps for insert to authenticated with check (exists (select 1 from public.pilotage_procedures p cross join public.team tm where p.id=procedure_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));
drop policy if exists pilotage_procedure_steps_update on public.pilotage_procedure_steps;
create policy pilotage_procedure_steps_update on public.pilotage_procedure_steps for update to authenticated using (exists (select 1 from public.pilotage_procedures p cross join public.team tm where p.id=procedure_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id))) with check (exists (select 1 from public.pilotage_procedures p cross join public.team tm where p.id=procedure_id and tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

-- Écritures : le créateur et le portefeuille sont contrôlés en base, pas par l'interface.
drop policy if exists pilotage_procedure_templates_insert on public.pilotage_procedure_templates;
create policy pilotage_procedure_templates_insert on public.pilotage_procedure_templates for insert to authenticated with check (created_by=auth.uid() and updated_by=auth.uid() and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedure_templates.portefeuille_id)));
drop policy if exists pilotage_procedure_templates_update on public.pilotage_procedure_templates;
create policy pilotage_procedure_templates_update on public.pilotage_procedure_templates for update to authenticated using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedure_templates.portefeuille_id))) with check (updated_by=auth.uid() and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedure_templates.portefeuille_id)));

drop policy if exists pilotage_procedures_insert on public.pilotage_procedures;
create policy pilotage_procedures_insert on public.pilotage_procedures for insert to authenticated with check (created_by=auth.uid() and updated_by=auth.uid() and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedures.portefeuille_id)));
drop policy if exists pilotage_procedures_update on public.pilotage_procedures;
create policy pilotage_procedures_update on public.pilotage_procedures for update to authenticated using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedures.portefeuille_id))) with check (updated_by=auth.uid() and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedures.portefeuille_id)));

drop policy if exists pilotage_procedure_events_insert on public.pilotage_procedure_events;
create policy pilotage_procedure_events_insert on public.pilotage_procedure_events for insert to authenticated with check (created_by=auth.uid() and exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_events.portefeuille_id and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

-- Les événements sont volontairement append-only : aucune policy UPDATE/DELETE.
grant select,insert,update on public.pilotage_procedure_templates to authenticated;
grant select,insert,update on public.pilotage_procedure_template_steps to authenticated;
grant select,insert,update on public.pilotage_procedures to authenticated;
grant select,insert,update on public.pilotage_procedure_steps to authenticated;
grant select,insert on public.pilotage_procedure_events to authenticated;
