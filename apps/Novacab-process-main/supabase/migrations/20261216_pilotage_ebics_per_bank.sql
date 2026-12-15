-- EBICS : une procédure indépendante par banque et par client.
-- Migration additive : les procédures et historiques existants sont conservés.
alter table public.pilotage_procedures
  add column if not exists ebics_bank_name text,
  add column if not exists ebics_bank_status text,
  add column if not exists ebics_is_active boolean,
  add column if not exists ebics_activated_at date;

-- Valeurs métier utilisées par le suivi bancaire.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'pilotage_procedures_ebics_bank_status_check'
      and conrelid = 'public.pilotage_procedures'::regclass
  ) then
    alter table public.pilotage_procedures
      add constraint pilotage_procedures_ebics_bank_status_check
      check (ebics_bank_status is null or ebics_bank_status in ('not_started','in_progress','validated','removed','blocked'));
  end if;
end $$;

-- Empêche de créer deux suivis actifs pour la même banque d'un même client.
create unique index if not exists pilotage_procedures_ebics_client_bank_uidx
  on public.pilotage_procedures (client_id, lower(btrim(ebics_bank_name)))
  where category = 'ebics' and client_id is not null and ebics_bank_name is not null;

create index if not exists pilotage_procedures_ebics_status_idx
  on public.pilotage_procedures (portefeuille_id, ebics_bank_status, ebics_is_active)
  where category = 'ebics';

comment on column public.pilotage_procedures.ebics_bank_name is 'Banque suivie par cette procédure EBICS indépendante.';
comment on column public.pilotage_procedures.ebics_bank_status is 'Statut propre à la banque : not_started, in_progress, validated, removed ou blocked.';
comment on column public.pilotage_procedures.ebics_is_active is 'Indique si la banque fait encore partie des banques actives du client.';
comment on column public.pilotage_procedures.ebics_activated_at is 'Date de mise en service EBICS confirmée par la banque.';

-- Import initial atomique : procédures, cinq étapes et événement d'origine.
-- SECURITY INVOKER conserve les contrôles RLS des tables utilisées.
create or replace function public.pilotage_import_ebics_banks(
  p_portefeuille_id text,
  p_banks jsonb,
  p_steps jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_bank jsonb;
  v_step jsonb;
  v_procedure_id uuid;
  v_client_id text;
  v_client_name text;
  v_bank_name text;
  v_bank_status text;
  v_active boolean;
  v_inserted integer := 0;
  v_skipped integer := 0;
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  select role into v_role from public.team
    where auth_user_id = v_user and coalesce(statut,'actif') = 'actif'
    limit 1;
  if v_role is null then raise exception 'Profil Novacab actif introuvable.'; end if;
  if v_role <> 'super_admin' and not exists (
    select 1 from public.team
    where auth_user_id = v_user and portefeuille_id = p_portefeuille_id
      and coalesce(statut,'actif') = 'actif'
  ) then raise exception 'Accès refusé à ce portefeuille.'; end if;
  if jsonb_typeof(p_banks) <> 'array' or jsonb_typeof(p_steps) <> 'array' then
    raise exception 'Données d’import EBICS invalides.';
  end if;

  for v_bank in select value from jsonb_array_elements(p_banks) loop
    v_client_id := v_bank->>'client_id';
    v_client_name := v_bank->>'client_name';
    v_bank_name := nullif(btrim(v_bank->>'bank_name'),'');
    v_bank_status := v_bank->>'bank_status';
    v_active := coalesce((v_bank->>'active')::boolean, false);
    if v_client_id is null or v_bank_name is null or v_bank_status not in ('validée','supprimée') then
      raise exception 'Une ligne du tableau EBICS est incomplète.';
    end if;
    if not exists (
      select 1 from public.clients c
      where c.id::text = v_client_id and c.portefeuille_id::text = p_portefeuille_id
    ) then raise exception 'Un client de l’import n’appartient pas au portefeuille sélectionné.'; end if;

    v_procedure_id := null;
    begin
      insert into public.pilotage_procedures (
        portefeuille_id, client_id, client_name, title, category, status, priority,
        owner_user_id, notes, created_by, updated_by, ebics_bank_name,
        ebics_bank_status, ebics_is_active, ebics_activated_at
      ) values (
        p_portefeuille_id, v_client_id, coalesce(v_client_name,'Client'),
        'EBICS – ' || v_bank_name, 'ebics',
        case when v_active then 'completed' else 'cancelled' end,
        'normal', v_user,
        'Reprise du tableau de suivi EBICS transmis le 12/11/2026. Statut source : ' || v_bank_status || '. Date d’activation non renseignée dans le tableau initial.',
        v_user, v_user, v_bank_name,
        case when v_active then 'validated' else 'removed' end,
        v_active, null
      ) returning id into v_procedure_id;
    exception when unique_violation then
      v_skipped := v_skipped + 1;
      continue;
    end;

    for v_step in select value from jsonb_array_elements(p_steps) loop
      insert into public.pilotage_procedure_steps (
        procedure_id, title, description, position, is_required, weight,
        status, owner_user_id, completed_at, notes
      ) values (
        v_procedure_id, v_step->>'title', coalesce(v_step->>'description',''),
        coalesce((v_step->>'position')::integer,0), true, 1,
        case when v_active then 'completed' else 'not_applicable' end,
        v_user, null,
        case when v_active
          then 'Étape reprise comme réalisée d’après le statut EBICS installé du tableau initial. Date historique non communiquée.'
          else 'Banque supprimée dans le tableau initial.' end
      );
    end loop;

    insert into public.pilotage_procedure_events (
      portefeuille_id, procedure_id, event_type, description, payload, created_by
    ) values (
      p_portefeuille_id, v_procedure_id, 'imported',
      'Banque ' || v_bank_name || ' reprise depuis le tableau initial',
      jsonb_build_object('source','tableau_ebics_2026-11-12','bank_status',case when v_active then 'validated' else 'removed' end,'activated_at',null),
      v_user
    );
    v_inserted := v_inserted + 1;
  end loop;

  return jsonb_build_object('inserted',v_inserted,'skipped',v_skipped);
end;
$$;

revoke all on function public.pilotage_import_ebics_banks(text,jsonb,jsonb) from public;
grant execute on function public.pilotage_import_ebics_banks(text,jsonb,jsonb) to authenticated;
