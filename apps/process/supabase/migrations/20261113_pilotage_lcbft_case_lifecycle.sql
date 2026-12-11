-- Novacab Process — Phase A : cycle de vie des dossiers LCB-FT
-- A exécuter après les migrations core et questionnaire.
-- Ajoute la clôture motivée, la réouverture et les nouveaux cycles liés.
-- Ne supprime aucune donnée existante.

begin;

alter table public.lcbft_cases
  add column if not exists previous_case_id uuid null,
  add column if not exists opening_reason text null,
  add column if not exists closure_reason text null,
  add column if not exists closed_at timestamptz null,
  add column if not exists closed_by_user_id uuid null,
  add column if not exists reopened_at timestamptz null,
  add column if not exists reopened_by_user_id uuid null;

-- Une relation peut avoir plusieurs cycles historiques, mais un seul dossier non clôturé.
alter table public.lcbft_cases
  drop constraint if exists lcbft_cases_portefeuille_id_client_id_key;

create unique index if not exists lcbft_cases_one_open_per_client_idx
  on public.lcbft_cases (portefeuille_id, client_id)
  where status <> 'closed';

create index if not exists lcbft_cases_previous_case_idx
  on public.lcbft_cases (previous_case_id)
  where previous_case_id is not null;

alter table public.lcbft_cases
  drop constraint if exists lcbft_cases_previous_case_fk;
alter table public.lcbft_cases
  add constraint lcbft_cases_previous_case_fk
  foreign key (previous_case_id) references public.lcbft_cases(id) on delete restrict;

-- Les fonctions sont SECURITY DEFINER pour centraliser les transitions sensibles.
create or replace function public.lcbft_case_close(p_case_id uuid, p_reason text)
returns public.lcbft_cases
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare v_case public.lcbft_cases;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Un motif de clôture détaillé est obligatoire';
  end if;
  update public.lcbft_cases c
     set status = 'closed', closure_reason = pg_catalog.btrim(p_reason),
         closed_at = pg_catalog.now(), closed_by_user_id = auth.uid(),
         updated_by_user_id = auth.uid()
   where c.id = p_case_id
     and c.portefeuille_id = public.pilotage_my_portefeuille()
     and c.status = 'validated'
  returning c.* into v_case;
  if not found then raise exception 'Dossier introuvable ou non validé'; end if;
  insert into public.lcbft_case_events(case_id, portefeuille_id, actor_user_id, event_type, after_data)
  values (v_case.id, v_case.portefeuille_id, auth.uid(), 'CASE_CLOSED',
          pg_catalog.jsonb_build_object('reason', v_case.closure_reason, 'closed_at', v_case.closed_at));
  return v_case;
end;
$function$;

create or replace function public.lcbft_case_reopen(p_case_id uuid, p_reason text)
returns public.lcbft_cases
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare v_case public.lcbft_cases;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Un motif de réouverture détaillé est obligatoire';
  end if;
  update public.lcbft_cases c
     set status = 'in_progress', reopened_at = pg_catalog.now(),
         reopened_by_user_id = auth.uid(), updated_by_user_id = auth.uid()
   where c.id = p_case_id
     and c.portefeuille_id = public.pilotage_my_portefeuille()
     and c.status = 'closed'
  returning c.* into v_case;
  if not found then raise exception 'Dossier clôturé introuvable'; end if;
  -- Le motif est ajouté au journal via un événement explicite.
  insert into public.lcbft_case_events(case_id, portefeuille_id, actor_user_id, event_type, after_data)
  values (v_case.id, v_case.portefeuille_id, auth.uid(), 'CASE_REOPENED',
          pg_catalog.jsonb_build_object('reason', pg_catalog.btrim(p_reason)));
  return v_case;
end;
$function$;

create or replace function public.lcbft_case_new_cycle(p_previous_case_id uuid, p_reason text)
returns public.lcbft_cases
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare v_previous public.lcbft_cases; v_new public.lcbft_cases;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Un motif de nouveau cycle détaillé est obligatoire';
  end if;
  select c.* into v_previous
    from public.lcbft_cases c
   where c.id = p_previous_case_id
     and c.portefeuille_id = public.pilotage_my_portefeuille()
     and c.status = 'closed'
   for update;
  if not found then raise exception 'Le dossier précédent doit être clôturé'; end if;
  insert into public.lcbft_cases(
    portefeuille_id, client_id, status, risk_level, vigilance_level,
    created_by_user_id, updated_by_user_id, previous_case_id, opening_reason
  ) values (
    v_previous.portefeuille_id, v_previous.client_id, 'in_progress',
    'undetermined', 'undetermined', auth.uid(), auth.uid(),
    v_previous.id, pg_catalog.btrim(p_reason)
  ) returning * into v_new;
  insert into public.lcbft_case_events(case_id, portefeuille_id, actor_user_id, event_type, after_data)
  values (v_new.id, v_new.portefeuille_id, auth.uid(), 'CASE_NEW_CYCLE',
          pg_catalog.jsonb_build_object('previous_case_id', v_previous.id, 'reason', pg_catalog.btrim(p_reason)));
  return v_new;
end;
$function$;

-- Les utilisateurs authentifiés ne modifient directement que les observations.
-- Les changements de statut passent par les fonctions RPC ci-dessus.
revoke update on table public.lcbft_cases from authenticated;
grant update (observations, updated_by_user_id) on table public.lcbft_cases to authenticated;

revoke all on function public.lcbft_case_close(uuid, text) from public, anon;
revoke all on function public.lcbft_case_reopen(uuid, text) from public, anon;
revoke all on function public.lcbft_case_new_cycle(uuid, text) from public, anon;
grant execute on function public.lcbft_case_close(uuid, text) to authenticated;
grant execute on function public.lcbft_case_reopen(uuid, text) to authenticated;
grant execute on function public.lcbft_case_new_cycle(uuid, text) to authenticated;

commit;
