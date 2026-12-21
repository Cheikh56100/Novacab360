-- NOVACAB Temps: rattachement aux missions du référentiel Facturation et rapports responsables.
alter table public.novacab_time_entries
  add column if not exists mission_id uuid;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='novacab_time_entries_mission_fk') then
    alter table public.novacab_time_entries
      add constraint novacab_time_entries_mission_fk
      foreign key (mission_id) references public.novacab_missions(id) on delete restrict;
  end if;
end $$;

create index if not exists novacab_time_entries_portfolio_mission_date_idx
  on public.novacab_time_entries(portefeuille_id, mission_id, entry_date);

create or replace function public.novacab_time_validate_references()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare
  v_client_portfolio text;
  v_task_portfolio text;
  v_task_client text;
  v_mission_portfolio text;
  v_mission_client text;
begin
  if new.activity_scope='internal' then
    new.client_id:=null;
    new.mission_task_id:=null;
    new.mission_id:=null;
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
  if new.mission_id is not null then
    select portefeuille_id,client_id into v_mission_portfolio,v_mission_client
      from public.novacab_missions
      where id=new.mission_id and archived_at is null;
    if v_mission_portfolio is distinct from new.portefeuille_id
       or v_mission_client is distinct from new.client_id then
      raise exception 'La mission sélectionnée ne correspond pas au client et au portefeuille.';
    end if;
  end if;
  if new.mission_task_id is not null then
    select portefeuille_id,client_id into v_task_portfolio,v_task_client
      from public.novacab_mission_tasks
      where id=new.mission_task_id and archived_at is null;
    if v_task_portfolio is distinct from new.portefeuille_id
       or v_task_client is distinct from new.client_id then
      raise exception 'La tâche sélectionnée ne correspond pas au client et au portefeuille.';
    end if;
  end if;
  return new;
end $$;

-- Les managers du cabinet peuvent consulter les temps du portefeuille pour établir les rapports.
drop policy if exists novacab_time_entries_manager_reports_select on public.novacab_time_entries;
create policy novacab_time_entries_manager_reports_select
on public.novacab_time_entries for select to authenticated
using (
  exists (
    select 1 from public.team t
    where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=novacab_time_entries.portefeuille_id
      and lower(coalesce(t.statut,'actif')) in ('actif','active')
      and (
        lower(coalesce(t.role,'')) in ('admin','expert','super_admin','chef_mission','directeur_mission','cdm')
        or coalesce(t.roles,'{}'::text[]) && array['admin','expert','super_admin','chef_mission','directeur_mission','cdm']::text[]
      )
  )
);

drop policy if exists novacab_time_validations_manager_reports_select on public.novacab_time_week_validations;
create policy novacab_time_validations_manager_reports_select
on public.novacab_time_week_validations for select to authenticated
using (
  exists (
    select 1 from public.team t
    where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=novacab_time_week_validations.portefeuille_id
      and lower(coalesce(t.statut,'actif')) in ('actif','active')
      and (
        lower(coalesce(t.role,'')) in ('admin','expert','super_admin','chef_mission','directeur_mission','cdm')
        or coalesce(t.roles,'{}'::text[]) && array['admin','expert','super_admin','chef_mission','directeur_mission','cdm']::text[]
      )
  )
);
