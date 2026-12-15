-- Notifications internes LCB-FT liées aux événements du questionnaire.
-- Les notifications sont créées par trigger (pas d'insertion directe par le navigateur).
create table if not exists public.lcbft_notifications (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  questionnaire_id uuid not null references public.lcbft_questionnaires(id) on delete restrict,
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  user_id uuid,
  event_type text not null,
  title text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists lcbft_notifications_inbox_idx
  on public.lcbft_notifications(portefeuille_id, user_id, created_at desc);

alter table public.lcbft_notifications enable row level security;
drop policy if exists lcbft_notifications_read on public.lcbft_notifications;
create policy lcbft_notifications_read on public.lcbft_notifications
  for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille()
    and user_id = auth.uid());
drop policy if exists lcbft_notifications_mark_read on public.lcbft_notifications;
create policy lcbft_notifications_mark_read on public.lcbft_notifications
  for update to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille()
    and (user_id is null or user_id = auth.uid()))
  with check (portefeuille_id = public.pilotage_my_portefeuille()
    and user_id = auth.uid());

revoke all on public.lcbft_notifications from anon, authenticated;
grant select on public.lcbft_notifications to authenticated;
grant update (read_at) on public.lcbft_notifications to authenticated;

create or replace function public.lcbft_notify_questionnaire_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  q public.lcbft_questionnaires;
  v_user uuid;
  v_title text;
  v_message text;
  v_allowed_roles text[];
  v_allow_self boolean := false;
begin
  select * into q from public.lcbft_questionnaires where id = new.questionnaire_id;
  if not found then return new; end if;

  if new.event_type = 'SUBMITTED' then
    -- Seuls les membres ayant un rôle valideur reçoivent une notification individuelle.
    -- La liste des rôles et l'exception éventuelle aux quatre yeux suivent les réglages LDM.
    select approver_roles, allow_self_approval
      into v_allowed_roles, v_allow_self
      from public.ldm_settings
     where portefeuille_id = new.portefeuille_id;
    v_allowed_roles := coalesce(v_allowed_roles, array['expert','associe','admin','super_admin']);
    v_allow_self := coalesce(v_allow_self, false);

    v_title := 'Questionnaire LCB-FT à valider';
    v_message := 'Un questionnaire client est en attente de validation (version ' || q.version_number::text || ').';

    insert into public.lcbft_notifications
      (portefeuille_id, questionnaire_id, case_id, user_id, event_type, title, message)
    select distinct new.portefeuille_id, new.questionnaire_id, new.case_id, t.auth_user_id,
           'questionnaire.submitted', v_title, v_message
      from public.team t
     where t.portefeuille_id::text = new.portefeuille_id
       and t.auth_user_id is not null
       and array_remove(
             array[t.role::text] || coalesce((
               select array_agg(role_name)
                 from jsonb_array_elements_text(to_jsonb(t.roles)) as role_values(role_name)
             ), '{}'::text[]), null
           ) && v_allowed_roles
       and (v_allow_self or t.auth_user_id not in (q.created_by_user_id, q.submitted_by_user_id));
    return new;

  elsif new.event_type = 'REJECTED' then
    v_user := q.created_by_user_id;
    v_title := 'Questionnaire LCB-FT retourné';
    v_message := 'Le questionnaire a été retourné pour correction. Consultez le motif et apportez les modifications nécessaires.';
  elsif new.event_type = 'VALIDATED' then
    v_user := q.created_by_user_id;
    v_title := 'Questionnaire LCB-FT validé';
    v_message := 'Le questionnaire client (version ' || q.version_number::text || ') a été validé.';
  elsif new.event_type = 'REVISION_STARTED' then
    v_user := q.created_by_user_id;
    v_title := 'Révision du questionnaire démarrée';
    v_message := 'Une nouvelle version du questionnaire a été créée et doit être complétée puis soumise.';
  else
    return new;
  end if;

  insert into public.lcbft_notifications
    (portefeuille_id, questionnaire_id, case_id, user_id, event_type, title, message)
  values
    (new.portefeuille_id, new.questionnaire_id, new.case_id, v_user,
     'questionnaire.' || lower(new.event_type), v_title, v_message);
  return new;
end;
$$;

revoke all on function public.lcbft_notify_questionnaire_event() from public, anon, authenticated;
drop trigger if exists trg_lcbft_questionnaire_notifications on public.lcbft_questionnaire_events;
create trigger trg_lcbft_questionnaire_notifications
after insert on public.lcbft_questionnaire_events
for each row execute function public.lcbft_notify_questionnaire_event();
