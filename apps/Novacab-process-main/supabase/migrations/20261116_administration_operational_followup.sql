-- NOVACAB PROCESS 0.6.72 — suivi opérationnel, validation collaborateur et relances
alter table public.process_admin_requests drop constraint if exists process_admin_requests_status_check;
alter table public.process_admin_requests add column if not exists requested_close_status text null check (requested_close_status in ('termine','termine_avec_reserves'));
alter table public.process_admin_requests add constraint process_admin_requests_status_check
  check (status in ('a_traiter','en_cours','en_attente','validation_collaborateur','termine','termine_avec_reserves'));

-- Historique append-only : les événements ne peuvent pas être modifiés par les clients.
create table if not exists public.process_admin_activity (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  request_id uuid not null references public.process_admin_requests(id) on delete cascade,
  actor_id uuid null references auth.users(id) on delete set null,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists process_admin_activity_request_idx on public.process_admin_activity(request_id, created_at desc);
alter table public.process_admin_activity enable row level security;
drop policy if exists process_admin_activity_read on public.process_admin_activity;
create policy process_admin_activity_read on public.process_admin_activity for select to authenticated
using (portefeuille_id = (select t.portefeuille_id::text from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' limit 1)
  and (exists(select 1 from public.process_admin_requests r where r.id=request_id and r.created_by=auth.uid()) or public.process_is_admin(portefeuille_id)));
revoke all on public.process_admin_activity from anon, authenticated;
grant select on public.process_admin_activity to authenticated;

create or replace function public.process_log_admin_request()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op='INSERT' then
    insert into public.process_admin_activity(portefeuille_id,request_id,actor_id,event_type,details)
    values(new.portefeuille_id,new.id,auth.uid(),'request.created',jsonb_build_object('status',new.status,'title',new.title));
  else
    if old.status is distinct from new.status then
      insert into public.process_admin_activity(portefeuille_id,request_id,actor_id,event_type,details)
      values(new.portefeuille_id,new.id,auth.uid(),'request.status_changed',jsonb_build_object('from',old.status,'to',new.status));
    end if;
    if old.checklist is distinct from new.checklist then
      insert into public.process_admin_activity(portefeuille_id,request_id,actor_id,event_type,details)
      values(new.portefeuille_id,new.id,auth.uid(),'request.actions_updated',jsonb_build_object('action_count',jsonb_array_length(new.checklist)));
    end if;
    if old.assigned_to is distinct from new.assigned_to or old.due_at is distinct from new.due_at or old.close_note is distinct from new.close_note then
      insert into public.process_admin_activity(portefeuille_id,request_id,actor_id,event_type,details)
      values(new.portefeuille_id,new.id,auth.uid(),'request.details_updated',jsonb_build_object('assigned_to',new.assigned_to,'due_at',new.due_at));
    end if;
  end if;
  return new;
end $$;
revoke all on function public.process_log_admin_request() from public,anon,authenticated;
drop trigger if exists trg_process_log_admin_request on public.process_admin_requests;
create trigger trg_process_log_admin_request after insert or update on public.process_admin_requests for each row execute function public.process_log_admin_request();

-- Le demandeur est le seul à pouvoir confirmer ou refuser la clôture proposée.
create or replace function public.process_admin_request_collaborator_response(p_request_id uuid,p_accepted boolean,p_comment text default '')
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_row public.process_admin_requests;
begin
  select * into v_row from public.process_admin_requests where id=p_request_id for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if v_row.created_by <> auth.uid() then raise exception 'Seul le demandeur peut valider cette clôture'; end if;
  if v_row.status <> 'validation_collaborateur' then raise exception 'Cette demande n’est pas en attente de validation'; end if;
  update public.process_admin_requests set
    status=case when p_accepted then coalesce(v_row.requested_close_status,'termine') else 'en_cours' end,
    requested_close_status=case when p_accepted then null else null end,
    completed_at=case when p_accepted then now() else null end,
    close_note=case when coalesce(trim(p_comment),'')='' then close_note else close_note || E'\n\nRetour du collaborateur : ' || trim(p_comment) end,
    updated_at=now()
  where id=p_request_id;
  insert into public.process_admin_activity(portefeuille_id,request_id,actor_id,event_type,details)
  values(v_row.portefeuille_id,p_request_id,auth.uid(),case when p_accepted then 'request.validated' else 'request.reopened' end,jsonb_build_object('comment',trim(coalesce(p_comment,''))));
  return jsonb_build_object('success',true,'status',case when p_accepted then coalesce(v_row.requested_close_status,'termine') else 'en_cours' end);
end $$;
revoke all on function public.process_admin_request_collaborator_response(uuid,boolean,text) from public,anon;
grant execute on function public.process_admin_request_collaborator_response(uuid,boolean,text) to authenticated;

-- Relances quotidiennes : demandeur + responsables Administration & Direction, une notification par dossier et par jour.
create or replace function public.process_admin_send_overdue_reminders()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare v_count integer := 0;
begin
  with overdue_items as (
    select r.id request_id,r.portefeuille_id,r.created_by,r.title,r.due_at due_date,'Demande' item_label
    from public.process_admin_requests r
    where r.due_at < current_date and r.status not in ('termine','termine_avec_reserves')
    union all
    select r.id,r.portefeuille_id,r.created_by,r.title,(a.item->>'due_at')::date,
      coalesce(a.item->>'label','Action opérationnelle')
    from public.process_admin_requests r
    cross join lateral jsonb_array_elements(r.checklist) a(item)
    where coalesce((a.item->>'done')::boolean,false)=false
      and nullif(a.item->>'due_at','') is not null
      and (a.item->>'due_at')::date < current_date
      and r.status not in ('termine','termine_avec_reserves')
  ), overdue as (
    select request_id,portefeuille_id,created_by,title,min(due_date) due_date,
      string_agg(distinct item_label,', ') item_labels
    from overdue_items group by request_id,portefeuille_id,created_by,title
  ), recipients as (
    select o.request_id,o.portefeuille_id,o.created_by user_id,o.title,o.due_date,o.item_labels from overdue o
    union
    select o.request_id,o.portefeuille_id,t.auth_user_id,o.title,o.due_date,o.item_labels
    from overdue o join public.team t on t.portefeuille_id::text=o.portefeuille_id
    where t.auth_user_id is not null and coalesce(t.statut,'actif')='actif'
      and (lower(coalesce(t.role::text,'')) in ('admin','super_admin','expert','direction','directeur','associe','associé')
       or exists(select 1 from jsonb_array_elements_text(case when jsonb_typeof(to_jsonb(t.roles))='array' then to_jsonb(t.roles) else '[]'::jsonb end) x(role_name) where lower(x.role_name) in ('admin','super_admin','expert','direction','directeur','associe','associé')))
  )
  insert into public.process_admin_notifications(portefeuille_id,user_id,request_id,event_type,title,message)
  select x.portefeuille_id,x.user_id,x.request_id,'request.overdue', 'Relance : demande administrative en retard',
    x.title || ' — ' || x.item_labels || ' — échéance dépassée depuis le ' || to_char(x.due_date,'DD/MM/YYYY')
  from recipients x
  where not exists(select 1 from public.process_admin_notifications n where n.request_id=x.request_id and n.user_id=x.user_id and n.event_type='request.overdue' and n.created_at::date=current_date);
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.process_admin_send_overdue_reminders() from public,anon,authenticated;

-- pg_cron est facultatif selon le projet Supabase ; si activé, programme la relance chaque jour à 07:00 UTC.
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname='process-admin-overdue-daily';
    perform cron.schedule('process-admin-overdue-daily','0 7 * * *','select public.process_admin_send_overdue_reminders();');
  end if;
exception when undefined_table or undefined_function or insufficient_privilege then
  raise notice 'pg_cron indisponible : programmer process_admin_send_overdue_reminders() via Supabase Cron.';
end $$;
