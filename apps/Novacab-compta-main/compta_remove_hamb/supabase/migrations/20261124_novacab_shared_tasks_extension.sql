-- NOVACAB — Extension additive du référentiel commun des tâches
-- Tâches autonomes et liées à une mission, historique par tâche et relances communes.
-- Les anciennes tables et données sont conservées.
-- Pré-requis : exécuter les contrôles RLS et AUTOMATIONS avant cette migration.

begin;

do $$
begin
  if to_regclass('public.novacab_missions') is null
     or to_regclass('public.novacab_mission_tasks') is null
     or to_regclass('public.novacab_mission_events') is null then
    raise exception 'Le référentiel commun Novacab doit exister avant cette extension.';
  end if;
  if to_regclass('public.automation_runs') is null
     or to_regclass('public.notifications') is null
     or to_regclass('public.team') is null then
    raise exception 'Les tables automation_runs, notifications et team sont requises.';
  end if;
end;
$$;

-- 1. Autoriser les tâches autonomes.
alter table public.novacab_mission_tasks
  alter column mission_id drop not null;

-- 2. Champs complémentaires du Planning & Échéances.
alter table public.novacab_mission_tasks
  add column if not exists client_id text,
  add column if not exists category text,
  add column if not exists start_time time without time zone,
  add column if not exists duration_minutes integer,
  add column if not exists expected_item text,
  add column if not exists recurrence text,
  add column if not exists recurrence_end date,
  add column if not exists archived_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.novacab_mission_tasks'::regclass
      and conname = 'novacab_mission_tasks_duration_nonnegative'
  ) then
    alter table public.novacab_mission_tasks
      add constraint novacab_mission_tasks_duration_nonnegative
      check (duration_minutes is null or duration_minutes >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.novacab_mission_tasks'::regclass
      and conname = 'novacab_mission_tasks_recurrence_valid'
  ) then
    alter table public.novacab_mission_tasks
      add constraint novacab_mission_tasks_recurrence_valid
      check (recurrence is null or recurrence in ('hebdomadaire','mensuelle','trimestrielle','annuelle'));
  end if;
end;
$$;

create index if not exists novacab_mission_tasks_portfolio_due_active_idx
  on public.novacab_mission_tasks (portefeuille_id, due_date)
  where archived_at is null;
create index if not exists novacab_mission_tasks_client_due_active_idx
  on public.novacab_mission_tasks (client_id, due_date)
  where archived_at is null;
create index if not exists novacab_mission_tasks_mission_order_active_idx
  on public.novacab_mission_tasks (mission_id, sort_order)
  where archived_at is null;
create index if not exists novacab_mission_tasks_responsible_due_active_idx
  on public.novacab_mission_tasks (responsible_id, due_date)
  where archived_at is null;

-- 3. Autoriser les événements liés à une tâche autonome.
alter table public.novacab_mission_events
  alter column mission_id drop not null;

alter table public.novacab_mission_events
  add column if not exists task_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.novacab_mission_events'::regclass
      and conname = 'novacab_mission_events_task_id_fkey'
  ) then
    alter table public.novacab_mission_events
      add constraint novacab_mission_events_task_id_fkey
      foreign key (task_id) references public.novacab_mission_tasks(id) on delete restrict;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.novacab_mission_events'::regclass
      and conname = 'novacab_mission_events_mission_or_task_check'
  ) then
    alter table public.novacab_mission_events
      add constraint novacab_mission_events_mission_or_task_check
      check (mission_id is not null or task_id is not null);
  end if;
end;
$$;

create index if not exists novacab_mission_events_task_created_idx
  on public.novacab_mission_events (task_id, created_at desc)
  where task_id is not null;

-- 4. Contrôle d'accès des tâches autonomes sans client (règle B).
-- Créateur ou responsable : membre actif du même portefeuille.
-- Gestionnaire complet et super-administrateur : accès selon les fonctions existantes.
create or replace function public.novacab_can_access_autonomous_task_context(
  p_portefeuille_id text,
  p_client_id text,
  p_created_by uuid,
  p_responsible_id text
)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select
    p_portefeuille_id is not null
    and btrim(p_portefeuille_id) <> ''
    and (
      -- Les tâches autonomes avec client conservent le contrôle d'accès client existant.
      (
        p_client_id is not null and btrim(p_client_id) <> ''
        and (
          public.is_super_admin()
          or public.pilotage_can_access_client_id(p_portefeuille_id, p_client_id)
        )
      )
      or
      -- Pour les tâches sans client : option B confirmée.
      (
        (p_client_id is null or btrim(p_client_id) = '')
        and (
          public.is_super_admin()
          or public.pilotage_is_full_dossier_manager(p_portefeuille_id)
          or (
            p_created_by = auth.uid()
            and exists (
              select 1
              from public.team tm
              where tm.auth_user_id = auth.uid()
                and tm.portefeuille_id::text = p_portefeuille_id
                and lower(coalesce(tm.statut, 'actif')) = 'actif'
            )
          )
          or exists (
            select 1
            from public.team tm
            where tm.id::text = p_responsible_id
              and tm.auth_user_id = auth.uid()
              and tm.portefeuille_id::text = p_portefeuille_id
              and lower(coalesce(tm.statut, 'actif')) = 'actif'
          )
        )
      )
    );
$function$;

revoke all on function public.novacab_can_access_autonomous_task_context(text, text, uuid, text)
  from public, anon;
grant execute on function public.novacab_can_access_autonomous_task_context(text, text, uuid, text)
  to authenticated;

-- Les policies des tâches liées à une mission restent inchangées.
drop policy if exists novacab_mission_tasks_autonomous_select on public.novacab_mission_tasks;
create policy novacab_mission_tasks_autonomous_select
  on public.novacab_mission_tasks
  for select to authenticated
  using (
    mission_id is null
    and public.novacab_can_access_autonomous_task_context(portefeuille_id, client_id, created_by, responsible_id)
  );

drop policy if exists novacab_mission_tasks_autonomous_insert on public.novacab_mission_tasks;
create policy novacab_mission_tasks_autonomous_insert
  on public.novacab_mission_tasks
  for insert to authenticated
  with check (
    mission_id is null
    and created_by = auth.uid()
    and public.novacab_can_access_autonomous_task_context(portefeuille_id, client_id, created_by, responsible_id)
  );

drop policy if exists novacab_mission_tasks_autonomous_update on public.novacab_mission_tasks;
create policy novacab_mission_tasks_autonomous_update
  on public.novacab_mission_tasks
  for update to authenticated
  using (
    mission_id is null
    and public.novacab_can_access_autonomous_task_context(portefeuille_id, client_id, created_by, responsible_id)
  )
  with check (
    mission_id is null
    and public.novacab_can_access_autonomous_task_context(portefeuille_id, client_id, created_by, responsible_id)
  );

drop policy if exists novacab_mission_tasks_autonomous_delete on public.novacab_mission_tasks;
create policy novacab_mission_tasks_autonomous_delete
  on public.novacab_mission_tasks
  for delete to authenticated
  using (
    mission_id is null
    and portefeuille_id is not null
    and (
      public.is_super_admin()
      or public.pilotage_is_full_dossier_manager(portefeuille_id)
    )
  );

-- 5. Contrôle des événements : la tâche, son portefeuille et sa mission éventuelle doivent correspondre.
create or replace function public.novacab_can_access_shared_task_event(
  p_task_id uuid,
  p_portefeuille_id text,
  p_mission_id uuid
)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select exists (
    select 1
    from public.novacab_mission_tasks t
    where t.id = p_task_id
      and t.portefeuille_id = p_portefeuille_id
      and t.mission_id is not distinct from p_mission_id
      and (
        (t.mission_id is not null and public.novacab_can_access_mission(t.mission_id))
        or
        (
          t.mission_id is null
          and public.novacab_can_access_autonomous_task_context(
            t.portefeuille_id, t.client_id, t.created_by, t.responsible_id
          )
        )
      )
  );
$function$;

revoke all on function public.novacab_can_access_shared_task_event(uuid, text, uuid)
  from public, anon;
grant execute on function public.novacab_can_access_shared_task_event(uuid, text, uuid)
  to authenticated;

drop policy if exists novacab_mission_events_select on public.novacab_mission_events;
create policy novacab_mission_events_select
  on public.novacab_mission_events
  for select to authenticated
  using (
    (
      mission_id is not null
      and public.novacab_can_access_mission(mission_id)
      and (
        task_id is null
        or public.novacab_can_access_shared_task_event(task_id, portefeuille_id, mission_id)
      )
    )
    or (
      mission_id is null
      and task_id is not null
      and public.novacab_can_access_shared_task_event(task_id, portefeuille_id, null)
    )
  );

drop policy if exists novacab_mission_events_insert on public.novacab_mission_events;
create policy novacab_mission_events_insert
  on public.novacab_mission_events
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and (
      (
        mission_id is not null
        and public.novacab_can_access_mission(mission_id)
        and (
          task_id is null
          or public.novacab_can_access_shared_task_event(task_id, portefeuille_id, mission_id)
        )
      )
      or (
        mission_id is null
        and task_id is not null
        and public.novacab_can_access_shared_task_event(task_id, portefeuille_id, null)
      )
    )
  );

-- 6. Planification J+7/J+15/J+30/J+45 pour les tâches communes.
-- Les mises à jour rafraîchissent le payload ; les tâches terminées/annulées/archivées
-- clôturent leurs relances en attente sans toucher aux relances déjà traitées.
create or replace function public.novacab_schedule_shared_task_followups()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_anchor date;
  v_label text;
  v_payload jsonb;
begin
  if new.portefeuille_id is null or btrim(new.portefeuille_id) = '' then
    raise exception 'Impossible de planifier les relances : portefeuille_id manquant';
  end if;

  v_label := coalesce(nullif(btrim(new.title), ''), 'Tâche');
  v_payload := jsonb_build_object(
    'label', v_label,
    'task_name', v_label,
    'client_id', new.client_id,
    'responsable_id', new.responsible_id,
    'shared_task', true,
    'mission_id', new.mission_id
  );

  if tg_op = 'UPDATE' then
    if new.archived_at is not null
       or lower(coalesce(new.status, '')) in ('completed', 'cancelled') then
      update public.automation_runs
         set status = 'done', executed_at = now()
       where portefeuille_id = new.portefeuille_id
         and entity_type = 'task'
         and entity_id = new.id::text
         and status = 'pending';
    else
      update public.automation_runs
         set payload = v_payload
       where portefeuille_id = new.portefeuille_id
         and entity_type = 'task'
         and entity_id = new.id::text
         and status = 'pending';
    end if;
    return new;
  end if;

  if new.archived_at is not null
     or lower(coalesce(new.status, '')) in ('completed', 'cancelled') then
    return new;
  end if;

  v_anchor := coalesce(new.created_at::date, current_date);
  insert into public.automation_runs
    (portefeuille_id, rule_key, entity_type, entity_id, status, scheduled_for, payload)
  select new.portefeuille_id, 'J+' || d.day_offset::text, 'task', new.id::text,
         'pending', v_anchor + d.day_offset, v_payload
  from unnest(array[7,15,30,45]) as d(day_offset)
  on conflict (portefeuille_id, rule_key, entity_type, entity_id) do nothing;

  return new;
end;
$function$;

revoke all on function public.novacab_schedule_shared_task_followups()
  from public, anon, authenticated;
drop trigger if exists novacab_shared_tasks_schedule_followups on public.novacab_mission_tasks;
create trigger novacab_shared_tasks_schedule_followups
  after insert or update on public.novacab_mission_tasks
  for each row execute function public.novacab_schedule_shared_task_followups();

-- 7. Traitement quotidien : référentiel commun d'abord, puis repli sur public.tasks.
-- Le cron existant reste inchangé et continue d'appeler process_due_automation_runs(500).
create or replace function public.process_due_automation_runs(p_limit integer default 500)
returns integer
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth'
as $function$
declare
  r record;
  v_user_id text;
  v_task_status text;
  v_task_archived timestamptz;
  v_task_name text;
  v_client_id text;
  processed integer := 0;
begin
  for r in
    select ar.*
    from public.automation_runs ar
    where ar.status = 'pending'
      and ar.scheduled_for is not null
      and ar.scheduled_for <= current_date
      and ar.entity_type = 'task'
    order by ar.scheduled_for asc, ar.created_at asc
    limit greatest(1, least(coalesce(p_limit, 500), 1000))
    for update skip locked
  loop
    -- 1) Chercher d'abord dans le référentiel partagé.
    select t.status, t.archived_at, t.title, t.client_id,
           coalesce(tm_resp.auth_user_id, tm_creator.auth_user_id)::text
      into v_task_status, v_task_archived, v_task_name, v_client_id, v_user_id
    from public.novacab_mission_tasks t
    left join public.team tm_resp
      on tm_resp.id::text = t.responsible_id
     and tm_resp.portefeuille_id::text = t.portefeuille_id
     and lower(coalesce(tm_resp.statut, 'actif')) = 'actif'
    left join public.team tm_creator
      on tm_creator.auth_user_id = t.created_by
     and tm_creator.portefeuille_id::text = t.portefeuille_id
     and lower(coalesce(tm_creator.statut, 'actif')) = 'actif'
    where t.id::text = r.entity_id
      and t.portefeuille_id = r.portefeuille_id;

    -- 2) Repli sur l'ancien modèle pour les relances historiques.
    if not found then
      select t.statut, t.date_archivage, t.nom, t.client_id,
             tm_resp.auth_user_id::text
        into v_task_status, v_task_archived, v_task_name, v_client_id, v_user_id
      from public.tasks t
      left join public.team tm_resp
        on tm_resp.id::text = coalesce(t.responsable_id, t.assignee_id)
       and tm_resp.portefeuille_id::text = t.portefeuille_id
       and lower(coalesce(tm_resp.statut, 'actif')) = 'actif'
      where t.id::text = r.entity_id
        and t.portefeuille_id = r.portefeuille_id;
    end if;

    -- Les anciennes lignes orphelines restent inchangées.
    if not found then
      continue;
    end if;

    if v_task_archived is not null
       or lower(coalesce(v_task_status, '')) in
          ('termine', 'realisee', 'completed', 'done', 'annulee', 'cancelled') then
      update public.automation_runs
         set status = 'done', executed_at = now()
       where id = r.id;
      processed := processed + 1;
      continue;
    end if;

    -- Responsable prioritaire, créateur en solution de repli.
    if v_user_id is null then
      continue;
    end if;

    insert into public.notifications
      (portefeuille_id, user_id, client_id, type, title, message, action, dedupe_key)
    values
      (r.portefeuille_id,
       v_user_id,
       v_client_id,
       'followup',
       'Relance ' || r.rule_key || ' à traiter',
       coalesce(nullif(v_task_name, ''), r.payload->>'label', 'Tâche')
         || ' : échéance de relance ' || r.rule_key,
       jsonb_build_object('entity_type', 'task', 'entity_id', r.entity_id, 'rule_key', r.rule_key),
       'followup:' || r.portefeuille_id || ':' || r.rule_key || ':task:' || r.entity_id)
    on conflict (portefeuille_id, dedupe_key) where dedupe_key is not null do nothing;

    update public.automation_runs
       set status = 'done', executed_at = now()
     where id = r.id;
    processed := processed + 1;
  end loop;

  return processed;
end;
$function$;

revoke all on function public.process_due_automation_runs(integer)
  from public, anon, authenticated;
grant execute on function public.process_due_automation_runs(integer)
  to service_role;

commit;
