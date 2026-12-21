-- NOVACAB PROCESS — Budgets horaires par dossier et mission.
-- Table distincte des budgets financiers : aucune donnée existante n'est modifiée.
begin;

create table if not exists public.process_time_budgets (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null references public.portefeuilles(id) on delete cascade,
  client_id text not null references public.clients(id) on delete restrict,
  mission_task_id uuid null references public.novacab_mission_tasks(id) on delete restrict,
  budget_year integer not null check (budget_year between 2000 and 2200),
  budget_key text not null,
  budget_minutes integer not null check (budget_minutes > 0),
  alert_threshold_percent integer not null default 80 check (alert_threshold_percent between 1 and 100),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint process_time_budgets_key_scope_check check (
    (mission_task_id is null and budget_key = 'dossier:' || client_id)
    or (mission_task_id is not null and budget_key = 'mission:' || mission_task_id::text)
  ),
  constraint process_time_budgets_portfolio_year_key unique (portefeuille_id, budget_year, budget_key)
);

create index if not exists process_time_budgets_client_year_idx
  on public.process_time_budgets(portefeuille_id, client_id, budget_year);
create index if not exists process_time_budgets_task_year_idx
  on public.process_time_budgets(mission_task_id, budget_year)
  where mission_task_id is not null;

create or replace function public.process_time_budgets_validate_scope()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if not exists (
    select 1 from public.clients c
    where c.id = new.client_id and c.portefeuille_id = new.portefeuille_id
  ) then
    raise exception 'Le dossier ne correspond pas au portefeuille du budget horaire.';
  end if;
  if new.mission_task_id is not null and not exists (
    select 1 from public.novacab_mission_tasks t
    where t.id = new.mission_task_id
      and t.client_id = new.client_id
      and t.portefeuille_id = new.portefeuille_id
      and t.archived_at is null
  ) then
    raise exception 'La mission doit appartenir au dossier et au portefeuille du budget horaire.';
  end if;
  new.updated_at := now();
  return new;
end;
$function$;

drop trigger if exists process_time_budgets_validate_scope on public.process_time_budgets;
create trigger process_time_budgets_validate_scope
before insert or update on public.process_time_budgets
for each row execute function public.process_time_budgets_validate_scope();

alter table public.process_time_budgets enable row level security;
drop policy if exists process_time_budgets_select on public.process_time_budgets;
create policy process_time_budgets_select on public.process_time_budgets
for select to authenticated using (public.process_is_admin(portefeuille_id) or public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists process_time_budgets_insert on public.process_time_budgets;
create policy process_time_budgets_insert on public.process_time_budgets
for insert to authenticated with check (created_by = (select auth.uid()) and public.process_is_admin(portefeuille_id));
drop policy if exists process_time_budgets_update on public.process_time_budgets;
create policy process_time_budgets_update on public.process_time_budgets
for update to authenticated using (public.process_is_admin(portefeuille_id))
with check (public.process_is_admin(portefeuille_id));
drop policy if exists process_time_budgets_delete on public.process_time_budgets;
create policy process_time_budgets_delete on public.process_time_budgets
for delete to authenticated using (public.process_is_admin(portefeuille_id));

revoke all on public.process_time_budgets from anon;
grant select, insert, update, delete on public.process_time_budgets to authenticated;
revoke all on function public.process_time_budgets_validate_scope() from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
