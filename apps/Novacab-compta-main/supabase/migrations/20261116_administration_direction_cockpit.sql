-- NOVACAB PROCESS 0.6.70 — Centre administratif, sorties clients et notifications
-- Les collaborateurs ne voient que leurs demandes ; l'administration/direction voit le cabinet.

create table if not exists public.process_admin_requests (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text null,
  created_by uuid not null references auth.users(id) on delete restrict,
  type text not null,
  title text not null,
  description text not null default '',
  priority text not null default 'normale' check (priority in ('normale','haute','urgente')),
  status text not null default 'a_traiter' check (status in ('a_traiter','en_cours','en_attente','termine','termine_avec_reserves')),
  assigned_to text null,
  due_at date null,
  checklist jsonb not null default '[]'::jsonb,
  close_note text not null default '',
  completed_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint process_admin_requests_checklist_array check (jsonb_typeof(checklist) = 'array')
);
alter table public.process_admin_requests drop constraint if exists process_admin_requests_status_check;
alter table public.process_admin_requests add constraint process_admin_requests_status_check check (status in ('a_traiter','en_cours','en_attente','termine','termine_avec_reserves'));
create index if not exists process_admin_requests_cabinet_idx on public.process_admin_requests(portefeuille_id, created_at desc);
create index if not exists process_admin_requests_creator_idx on public.process_admin_requests(created_by, created_at desc);
create index if not exists process_admin_requests_status_idx on public.process_admin_requests(portefeuille_id, status, priority);

create or replace function public.process_is_admin(p_portefeuille_id text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and t.portefeuille_id::text = p_portefeuille_id
      and coalesce(t.statut, 'actif') = 'actif'
      and (
        lower(coalesce(t.role::text,'')) in ('admin','super_admin','expert','direction','directeur','associe','associé')
        or exists (
          select 1 from jsonb_array_elements_text(
            case when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles) else '[]'::jsonb end
          ) r(role_name)
          where lower(r.role_name) in ('admin','super_admin','expert','direction','directeur','associe','associé')
        )
      )
  );
$$;
revoke all on function public.process_is_admin(text) from public, anon;
grant execute on function public.process_is_admin(text) to authenticated;

alter table public.process_admin_requests enable row level security;
drop policy if exists process_admin_requests_select on public.process_admin_requests;
create policy process_admin_requests_select on public.process_admin_requests for select to authenticated
using (
  portefeuille_id = (select t.portefeuille_id::text from public.team t where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif')='actif' limit 1)
  and (created_by = auth.uid() or public.process_is_admin(portefeuille_id))
);
drop policy if exists process_admin_requests_insert on public.process_admin_requests;
create policy process_admin_requests_insert on public.process_admin_requests for insert to authenticated
with check (
  created_by = auth.uid()
  and portefeuille_id = (select t.portefeuille_id::text from public.team t where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif')='actif' limit 1)
);
drop policy if exists process_admin_requests_update on public.process_admin_requests;
create policy process_admin_requests_update on public.process_admin_requests for update to authenticated
using (public.process_is_admin(portefeuille_id))
with check (public.process_is_admin(portefeuille_id));
revoke all on public.process_admin_requests from anon;
grant select, insert, update on public.process_admin_requests to authenticated;

create table if not exists public.process_admin_notifications (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid null references public.process_admin_requests(id) on delete cascade,
  event_type text not null,
  title text not null,
  message text not null default '',
  read_at timestamptz null,
  created_at timestamptz not null default now()
);
create index if not exists process_admin_notifications_inbox_idx on public.process_admin_notifications(user_id, read_at, created_at desc);
alter table public.process_admin_notifications enable row level security;
drop policy if exists process_admin_notifications_select on public.process_admin_notifications;
create policy process_admin_notifications_select on public.process_admin_notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists process_admin_notifications_update on public.process_admin_notifications;
create policy process_admin_notifications_update on public.process_admin_notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.process_admin_notifications from anon, authenticated;
grant select on public.process_admin_notifications to authenticated;
grant update (read_at) on public.process_admin_notifications to authenticated;

create or replace function public.process_notify_admin_request()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_title text;
  v_message text;
begin
  if tg_op = 'INSERT' then
    v_title := 'Nouvelle demande administrative';
    v_message := coalesce(new.title,'Demande') || ' — ' || left(coalesce(new.description,''), 220);
    insert into public.process_admin_notifications(portefeuille_id,user_id,request_id,event_type,title,message)
    select new.portefeuille_id, t.auth_user_id, new.id, 'request.created', v_title, v_message
    from public.team t
    where t.portefeuille_id::text = new.portefeuille_id
      and t.auth_user_id is not null and t.auth_user_id <> new.created_by
      and coalesce(t.statut,'actif')='actif'
      and (
        lower(coalesce(t.role::text,'')) in ('admin','super_admin','expert','direction','directeur','associe','associé')
        or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(to_jsonb(t.roles))='array' then to_jsonb(t.roles) else '[]'::jsonb end) r(role_name) where lower(r.role_name) in ('admin','super_admin','expert','direction','directeur','associe','associé'))
      );
  elsif tg_op = 'UPDATE' and (old.status is distinct from new.status or old.close_note is distinct from new.close_note) then
    insert into public.process_admin_notifications(portefeuille_id,user_id,request_id,event_type,title,message)
    values(new.portefeuille_id,new.created_by,new.id,'request.updated',
      case when new.status in ('termine','termine_avec_reserves') then 'Demande administrative clôturée' else 'Mise à jour de votre demande' end,
      coalesce(new.title,'Demande') || ' — statut : ' || new.status || case when coalesce(new.close_note,'')<>'' then '. '||left(new.close_note,220) else '' end);
  end if;
  return new;
end;
$$;
revoke all on function public.process_notify_admin_request() from public, anon, authenticated;
drop trigger if exists trg_process_admin_request_notifications on public.process_admin_requests;
create trigger trg_process_admin_request_notifications after insert or update on public.process_admin_requests for each row execute function public.process_notify_admin_request();

-- Realtime facultatif : l'interface conserve aussi un bouton d'actualisation.
do $$ begin
  alter publication supabase_realtime add table public.process_admin_requests;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.process_admin_notifications;
exception when duplicate_object then null; when undefined_object then null; end $$;
