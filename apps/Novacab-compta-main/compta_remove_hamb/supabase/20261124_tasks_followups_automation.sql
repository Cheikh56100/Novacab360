-- NOVACAB COMPTA 0.6.28
-- Relances automatiques J+7 / J+15 / J+30 / J+45 pour chaque nouvelle tâche.
-- A executer une seule fois dans Supabase SQL Editor.
-- Les echeances sont calculees depuis date_creation (jour de creation inclus comme J0).
-- Les notifications sont adressees au responsable actuel de la tache via team.auth_user_id.

begin;

-- 1) Verrouiller la fonction generique existante : elle ne doit pas etre appelable
-- directement par un utilisateur authentifie. Le trigger ci-dessous cree les jalons.
do $$
begin
  if to_regclass('public.tasks') is null then
    raise exception 'Table public.tasks introuvable';
  end if;
  if to_regclass('public.automation_runs') is null then
    raise exception 'Table public.automation_runs introuvable';
  end if;
  if to_regclass('public.notifications') is null then
    raise exception 'Table public.notifications introuvable';
  end if;
  if to_regclass('public.team') is null then
    raise exception 'Table public.team introuvable';
  end if;
  if to_regprocedure('public.process_due_automation_runs(integer)') is null then
    raise exception 'Fonction process_due_automation_runs(integer) introuvable';
  end if;
end $$;

-- 2) Generation idempotente des quatre jalons a l'insertion d'une tache.
create or replace function public.novacab_schedule_task_followups()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anchor date;
  v_label text;
  v_payload jsonb;
begin
  if new.portefeuille_id is null or btrim(new.portefeuille_id) = '' then
    raise exception 'Impossible de planifier les relances : portefeuille_id manquant';
  end if;

  v_anchor := coalesce(new.date_creation::date, current_date);
  v_label := coalesce(nullif(btrim(new.nom), ''), 'Tache');
  v_payload := jsonb_build_object(
    'label', v_label,
    'task_name', v_label,
    'client_id', new.client_id,
    'responsable_id', coalesce(new.responsable_id, new.assignee_id)
  );

  insert into public.automation_runs
    (portefeuille_id, rule_key, entity_type, entity_id, status, scheduled_for, payload)
  select new.portefeuille_id, 'J+' || d::text, 'task', new.id::text,
         'pending', v_anchor + d, v_payload
  from unnest(array[7,15,30,45]) as d
  on conflict (portefeuille_id, rule_key, entity_type, entity_id)
  do update set
    scheduled_for = excluded.scheduled_for,
    payload = excluded.payload,
    status = 'pending',
    executed_at = null;

  return new;
end;
$$;

revoke all on function public.novacab_schedule_task_followups() from public, anon, authenticated;
drop trigger if exists novacab_tasks_schedule_followups on public.tasks;
create trigger novacab_tasks_schedule_followups
after insert on public.tasks
for each row execute function public.novacab_schedule_task_followups();

-- 3) Traitement des jalons echus. Seul service_role peut appeler cette fonction.
-- Une tache terminee/archivee est ignoree. Si aucun responsable actif n'est trouve,
-- le jalon reste pending et sera retente au prochain passage.
create or replace function public.process_due_automation_runs(p_limit integer default 500)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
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
    -- Les anciennes lignes orphelines sont conservees sans etre modifiees.
    select t.statut, t.date_archivage, t.nom, t.client_id,
           tm.auth_user_id::text
      into v_task_status, v_task_archived, v_task_name, v_client_id, v_user_id
    from public.tasks t
    left join public.team tm
      on tm.id::text = coalesce(t.responsable_id, t.assignee_id)
     and tm.portefeuille_id = t.portefeuille_id
     and coalesce(tm.statut, 'actif') = 'actif'
    where t.id::text = r.entity_id
      and t.portefeuille_id = r.portefeuille_id;

    if not found then
      continue;
    end if;

    if v_task_archived is not null or v_task_status = 'termine' then
      update public.automation_runs
         set status = 'done', executed_at = now()
       where id = r.id;
      processed := processed + 1;
      continue;
    end if;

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
       coalesce(nullif(v_task_name, ''), r.payload->>'label', 'Tache') || ' : échéance de relance ' || r.rule_key,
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
$$;

revoke all on function public.process_due_automation_runs(integer) from public, anon, authenticated;
grant execute on function public.process_due_automation_runs(integer) to service_role;

-- Index utile pour la lecture quotidienne des jalons dus.
create index if not exists automation_runs_due_tasks_idx
  on public.automation_runs(status, scheduled_for, created_at)
  where entity_type = 'task';

commit;

-- ETAPE A PLANIFIER : execution quotidienne de
--   select public.process_due_automation_runs(500);
-- via Supabase Cron (extension pg_cron a activer si disponible) ou un ordonnanceur
-- externe appelant la RPC avec une cle service_role conservee cote serveur uniquement.
-- Ne jamais exposer la cle service_role dans le navigateur.
