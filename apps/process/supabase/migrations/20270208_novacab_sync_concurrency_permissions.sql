-- Novacab Core — concurrence optimiste, patchs JSONB et garde-fous d'accès.
-- À appliquer une seule fois sur le projet Supabase partagé par Process et Compta.

begin;

alter table public.clients
  add column if not exists sync_version bigint not null default 1;

grant select (sync_version) on table public.clients to authenticated;

grant select (sync_version) on table public.clients to authenticated;

create or replace function public.novacab_clients_sync_version_bump()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.data is distinct from old.data then
    new.sync_version := coalesce(old.sync_version, 1) + 1;
  else
    new.sync_version := coalesce(old.sync_version, new.sync_version, 1);
  end if;
  return new;
end;
$$;

drop trigger if exists novacab_clients_sync_version_bump on public.clients;
create trigger novacab_clients_sync_version_bump
before update on public.clients
for each row execute function public.novacab_clients_sync_version_bump();

-- Fusion JSON Merge Patch : clé absente = conservée ; valeur JSON null = supprimée ;
-- objet = fusion récursive ; tableau/scalar = remplacement.
create or replace function public.novacab_jsonb_merge_patch(p_target jsonb, p_patch jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_result jsonb := case when jsonb_typeof(p_target) = 'object' then p_target else '{}'::jsonb end;
  v_item record;
  v_existing jsonb;
begin
  if p_patch is null then return v_result; end if;
  if jsonb_typeof(p_patch) <> 'object' then
    if p_patch = 'null'::jsonb then return '{}'::jsonb; end if;
    return p_patch;
  end if;
  for v_item in select key, value from jsonb_each(p_patch) loop
    if v_item.value = 'null'::jsonb then
      v_result := v_result - v_item.key;
    elsif jsonb_typeof(v_item.value) = 'object' then
      v_existing := v_result -> v_item.key;
      v_result := jsonb_set(v_result, array[v_item.key], public.novacab_jsonb_merge_patch(v_existing, v_item.value), true);
    else
      v_result := jsonb_set(v_result, array[v_item.key], v_item.value, true);
    end if;
  end loop;
  return v_result;
end;
$$;

revoke all on function public.novacab_jsonb_merge_patch(jsonb,jsonb) from public, anon;
grant execute on function public.novacab_jsonb_merge_patch(jsonb,jsonb) to authenticated;

-- Remplace l'ancienne RPC à 4 paramètres : les clients doivent envoyer un patch
-- et la version lue avec le dossier. Une version obsolète renvoie SQLSTATE 40001.
drop function if exists public.novacab_sync_client_profile(text, text, jsonb, jsonb);
create function public.novacab_sync_client_profile(
  p_client_id text,
  p_portefeuille_id text,
  p_expected_version bigint,
  p_client_data_patch jsonb,
  p_profile_patch jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_current_data jsonb;
  v_next_data jsonb;
  v_saved_version bigint;
  v_patch jsonb := coalesce(p_profile_patch, '{}'::jsonb);
  v_is_manager boolean := false;
  v_protected_keys text[] := array[
    'archiveDossier','statutDossier','corbeilleDossier',
    'collaborateur_id','collab','responsable_id','responsableId',
    'expert_id','expert','directeurMission_id','directeurMission',
    'chefMission_id','chefMission','collaborateurAssistant_id','collaborateurAssistant'
  ];
  v_key text;
begin
  if v_user_id is null then
    raise exception 'Authentification requise pour synchroniser le dossier.' using errcode = '42501';
  end if;
  if nullif(trim(p_client_id), '') is null or nullif(trim(p_portefeuille_id), '') is null then
    raise exception 'Identifiant client ou portefeuille manquant.' using errcode = '22023';
  end if;
  if p_expected_version is null or p_expected_version < 1 then
    raise exception 'Version attendue du dossier manquante ou invalide.' using errcode = '22023';
  end if;
  if p_client_data_patch is null or jsonb_typeof(p_client_data_patch) <> 'object' then
    raise exception 'Le patch du dossier doit être un objet JSON.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.team t
    where t.auth_user_id = v_user_id
      and lower(coalesce(t.statut, 'actif')) = 'actif'
      and t.portefeuille_id::text = p_portefeuille_id
  ) then
    raise exception 'Accès refusé à ce portefeuille.' using errcode = '42501';
  end if;

  select c.data, c.sync_version
    into v_current_data, v_saved_version
  from public.clients c
  where c.id::text = p_client_id
    and c.portefeuille_id::text = p_portefeuille_id
  for update;

  if not found then
    raise exception 'Dossier introuvable ou non autorisé dans ce portefeuille.' using errcode = '42501';
  end if;
  if v_saved_version is distinct from p_expected_version then
    raise exception 'Conflit de synchronisation : le dossier a été modifié depuis sa dernière lecture.' using errcode = '40001';
  end if;

  v_is_manager := coalesce(public.pilotage_is_full_dossier_manager(p_portefeuille_id), false);
  if not v_is_manager then
    if not coalesce(public.pilotage_can_access_client_data(p_portefeuille_id, coalesce(v_current_data, '{}'::jsonb)), false) then
      raise exception 'Accès refusé à ce dossier selon les affectations.' using errcode = '42501';
    end if;
    foreach v_key in array v_protected_keys loop
      if p_client_data_patch ? v_key
         and (p_client_data_patch -> v_key) is distinct from (coalesce(v_current_data, '{}'::jsonb) -> v_key) then
        raise exception 'Modification non autorisée du champ sensible : %.', v_key using errcode = '42501';
      end if;
    end loop;
  end if;

  v_next_data := public.novacab_jsonb_merge_patch(coalesce(v_current_data, '{}'::jsonb), p_client_data_patch);
  if not v_is_manager and not coalesce(public.pilotage_can_access_client_data(p_portefeuille_id, v_next_data), false) then
    raise exception 'La modification proposée ferait sortir le dossier de votre périmètre autorisé.' using errcode = '42501';
  end if;

  update public.clients c
     set data = v_next_data
   where c.id::text = p_client_id
     and c.portefeuille_id::text = p_portefeuille_id
     and c.sync_version = p_expected_version
  returning c.data, c.sync_version into v_next_data, v_saved_version;

  if not found then
    raise exception 'Conflit de synchronisation : le dossier a changé pendant l''enregistrement.' using errcode = '40001';
  end if;

  insert into public.pilotage_client_profiles (
    portefeuille_id, client_id, legal, activity, leaders, shareholders,
    beneficial_owners, financials, contacts, relationship, source_meta, client_knowledge, honoraires,
    created_by, updated_by, updated_at
  ) values (
    p_portefeuille_id, p_client_id,
    coalesce(public.novacab_jsonb_merge_patch('{}'::jsonb, v_patch->'legal'), '{}'::jsonb),
    coalesce(public.novacab_jsonb_merge_patch('{}'::jsonb, v_patch->'activity'), '{}'::jsonb),
    case when v_patch ? 'leaders' then case when jsonb_typeof(v_patch->'leaders')='array' then v_patch->'leaders' else '[]'::jsonb end else '[]'::jsonb end,
    case when v_patch ? 'shareholders' then case when jsonb_typeof(v_patch->'shareholders')='array' then v_patch->'shareholders' else '[]'::jsonb end else '[]'::jsonb end,
    case when v_patch ? 'beneficial_owners' then case when jsonb_typeof(v_patch->'beneficial_owners')='array' then v_patch->'beneficial_owners' else '[]'::jsonb end else '[]'::jsonb end,
    case when v_patch ? 'financials' then case when jsonb_typeof(v_patch->'financials')='array' then v_patch->'financials' else '[]'::jsonb end else '[]'::jsonb end,
    case when v_patch ? 'contacts' then case when jsonb_typeof(v_patch->'contacts')='array' then v_patch->'contacts' else '[]'::jsonb end else '[]'::jsonb end,
    coalesce(public.novacab_jsonb_merge_patch('{}'::jsonb, v_patch->'relationship'), '{}'::jsonb),
    coalesce(public.novacab_jsonb_merge_patch('{}'::jsonb, v_patch->'source_meta'), '{}'::jsonb),
    coalesce(public.novacab_jsonb_merge_patch('{}'::jsonb, v_patch->'client_knowledge'), '{}'::jsonb),
    coalesce(public.novacab_jsonb_merge_patch('{}'::jsonb, v_patch->'honoraires'), '{}'::jsonb),
    v_user_id, v_user_id, now()
  )
  on conflict (portefeuille_id, client_id) do update set
    legal = case when v_patch ? 'legal' then public.novacab_jsonb_merge_patch(pilotage_client_profiles.legal, v_patch->'legal') else pilotage_client_profiles.legal end,
    activity = case when v_patch ? 'activity' then public.novacab_jsonb_merge_patch(pilotage_client_profiles.activity, v_patch->'activity') else pilotage_client_profiles.activity end,
    leaders = case when v_patch ? 'leaders' then case when jsonb_typeof(v_patch->'leaders')='array' then v_patch->'leaders' else '[]'::jsonb end else pilotage_client_profiles.leaders end,
    shareholders = case when v_patch ? 'shareholders' then case when jsonb_typeof(v_patch->'shareholders')='array' then v_patch->'shareholders' else '[]'::jsonb end else pilotage_client_profiles.shareholders end,
    beneficial_owners = case when v_patch ? 'beneficial_owners' then case when jsonb_typeof(v_patch->'beneficial_owners')='array' then v_patch->'beneficial_owners' else '[]'::jsonb end else pilotage_client_profiles.beneficial_owners end,
    financials = case when v_patch ? 'financials' then case when jsonb_typeof(v_patch->'financials')='array' then v_patch->'financials' else '[]'::jsonb end else pilotage_client_profiles.financials end,
    contacts = case when v_patch ? 'contacts' then case when jsonb_typeof(v_patch->'contacts')='array' then v_patch->'contacts' else '[]'::jsonb end else pilotage_client_profiles.contacts end,
    relationship = case when v_patch ? 'relationship' then public.novacab_jsonb_merge_patch(pilotage_client_profiles.relationship, v_patch->'relationship') else pilotage_client_profiles.relationship end,
    source_meta = case when v_patch ? 'source_meta' then public.novacab_jsonb_merge_patch(pilotage_client_profiles.source_meta, v_patch->'source_meta') else pilotage_client_profiles.source_meta end,
    client_knowledge = case when v_patch ? 'client_knowledge' then public.novacab_jsonb_merge_patch(pilotage_client_profiles.client_knowledge, v_patch->'client_knowledge') else pilotage_client_profiles.client_knowledge end,
    honoraires = case when v_patch ? 'honoraires' then public.novacab_jsonb_merge_patch(pilotage_client_profiles.honoraires, v_patch->'honoraires') else pilotage_client_profiles.honoraires end,
    updated_by = v_user_id,
    updated_at = now();

  return jsonb_build_object('client_id', p_client_id, 'portefeuille_id', p_portefeuille_id,
    'client_data', v_next_data, 'sync_version', v_saved_version, 'saved', true);
end;
$$;

revoke all on function public.novacab_sync_client_profile(text,text,bigint,jsonb,jsonb) from public, anon;
grant execute on function public.novacab_sync_client_profile(text,text,bigint,jsonb,jsonb) to authenticated;

comment on function public.novacab_sync_client_profile(text,text,bigint,jsonb,jsonb) is
'Enregistrement transactionnel par patch JSONB, version optimiste et contrôles de périmètre/permissions. Une valeur JSON null supprime la clé ; les tableaux sont remplacés en bloc.';

commit;
