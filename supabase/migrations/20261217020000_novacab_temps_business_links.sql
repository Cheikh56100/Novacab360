-- NOVACAB Temps: références métier et temps hors clients.
alter table public.novacab_time_entries
  add column if not exists activity_scope text not null default 'client'
    check (activity_scope in ('client','internal')),
  add column if not exists client_id text,
  add column if not exists mission_task_id uuid,
  add column if not exists internal_category text,
  add column if not exists client_label_snapshot text,
  add column if not exists mission_label_snapshot text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='novacab_time_entries_client_fk') then
    alter table public.novacab_time_entries
      add constraint novacab_time_entries_client_fk
      foreign key (client_id) references public.clients(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname='novacab_time_entries_task_fk') then
    alter table public.novacab_time_entries
      add constraint novacab_time_entries_task_fk
      foreign key (mission_task_id) references public.novacab_mission_tasks(id) on delete restrict;
  end if;
end $$;

alter table public.novacab_time_entries
  add constraint novacab_time_entries_scope_check check (
    (activity_scope='client' and client_id is not null and internal_category is null)
    or
    (activity_scope='internal' and client_id is null and mission_task_id is null
      and internal_category in ('administration','reunion','formation','prospection','organisation','communication','developpement','autre')
      and is_billable=false)
  ) not valid;

create index if not exists novacab_time_entries_portfolio_client_date_idx
  on public.novacab_time_entries(portefeuille_id,client_id,entry_date);
create index if not exists novacab_time_entries_portfolio_task_idx
  on public.novacab_time_entries(portefeuille_id,mission_task_id);

create or replace function public.novacab_time_validate_references()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_client_portfolio text; v_task_portfolio text; v_task_client text;
begin
  if new.activity_scope='internal' then
    new.client_id:=null;
    new.mission_task_id:=null;
    new.client_label_snapshot:='Hors clients NOVACAB';
    new.mission_label_snapshot:=null;
    new.is_billable:=false;
    return new;
  end if;
  if new.client_id is null then
    raise exception 'Une saisie client doit être rattachée à un client NOVACAB.';
  end if;
  select portefeuille_id into v_client_portfolio from public.clients where id=new.client_id;
  if v_client_portfolio is null or v_client_portfolio<>new.portefeuille_id then
    raise exception 'Le client sélectionné ne fait pas partie du portefeuille NOVACAB.';
  end if;
  if new.mission_task_id is not null then
    select portefeuille_id,client_id into v_task_portfolio,v_task_client
      from public.novacab_mission_tasks
      where id=new.mission_task_id and archived_at is null;
    if v_task_portfolio is distinct from new.portefeuille_id
       or v_task_client is distinct from new.client_id then
      raise exception 'La mission sélectionnée ne correspond pas au client et au portefeuille.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists novacab_time_entries_validate_references on public.novacab_time_entries;
create trigger novacab_time_entries_validate_references
before insert or update on public.novacab_time_entries
for each row execute function public.novacab_time_validate_references();

-- Existing free-text legacy rows remain readable, but new inserts are checked by the trigger.
