-- Synchronisation atomique du dossier et de son profil partagé Process / Compta.
-- SECURITY INVOKER : les politiques RLS existantes restent appliquées aux deux tables.
create or replace function public.novacab_sync_client_profile(
  p_client_id text,
  p_portefeuille_id text,
  p_client_data jsonb,
  p_profile_patch jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_saved_data jsonb;
  v_patch jsonb := coalesce(p_profile_patch, '{}'::jsonb);
begin
  if v_user_id is null then
    raise exception 'Authentification requise pour synchroniser le dossier.' using errcode = '42501';
  end if;
  if nullif(trim(p_client_id), '') is null or nullif(trim(p_portefeuille_id), '') is null then
    raise exception 'Identifiant client ou portefeuille manquant.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.team t
    where t.auth_user_id = v_user_id
      and coalesce(t.statut, 'actif') = 'actif'
      and t.portefeuille_id::text = p_portefeuille_id
  ) then
    raise exception 'Accès refusé à ce portefeuille.' using errcode = '42501';
  end if;

  update public.clients c
     set data = coalesce(p_client_data, '{}'::jsonb)
   where c.id::text = p_client_id
     and c.portefeuille_id::text = p_portefeuille_id
  returning c.data into v_saved_data;

  if not found then
    raise exception 'Dossier introuvable ou non autorisé dans ce portefeuille.' using errcode = '42501';
  end if;

  insert into public.pilotage_client_profiles (
    portefeuille_id, client_id, legal, activity, leaders, shareholders,
    beneficial_owners, financials, contacts, relationship, source_meta, client_knowledge, honoraires,
    created_by, updated_by, updated_at
  ) values (
    p_portefeuille_id,
    p_client_id,
    coalesce(v_patch->'legal', '{}'::jsonb),
    coalesce(v_patch->'activity', '{}'::jsonb),
    coalesce(v_patch->'leaders', '[]'::jsonb),
    coalesce(v_patch->'shareholders', '[]'::jsonb),
    coalesce(v_patch->'beneficial_owners', '[]'::jsonb),
    coalesce(v_patch->'financials', '[]'::jsonb),
    coalesce(v_patch->'contacts', '[]'::jsonb),
    coalesce(v_patch->'relationship', '{}'::jsonb),
    coalesce(v_patch->'source_meta', '{}'::jsonb),
    coalesce(v_patch->'client_knowledge', '{}'::jsonb),
    coalesce(v_patch->'honoraires', '{}'::jsonb),
    v_user_id, v_user_id, now()
  )
  on conflict (portefeuille_id, client_id) do update set
    legal = case when v_patch ? 'legal' then coalesce(pilotage_client_profiles.legal, '{}'::jsonb) || coalesce(excluded.legal, '{}'::jsonb) else pilotage_client_profiles.legal end,
    activity = case when v_patch ? 'activity' then coalesce(pilotage_client_profiles.activity, '{}'::jsonb) || coalesce(excluded.activity, '{}'::jsonb) else pilotage_client_profiles.activity end,
    leaders = case when v_patch ? 'leaders' then excluded.leaders else pilotage_client_profiles.leaders end,
    shareholders = case when v_patch ? 'shareholders' then excluded.shareholders else pilotage_client_profiles.shareholders end,
    beneficial_owners = case when v_patch ? 'beneficial_owners' then excluded.beneficial_owners else pilotage_client_profiles.beneficial_owners end,
    financials = case when v_patch ? 'financials' then excluded.financials else pilotage_client_profiles.financials end,
    contacts = case when v_patch ? 'contacts' then excluded.contacts else pilotage_client_profiles.contacts end,
    relationship = case when v_patch ? 'relationship' then coalesce(pilotage_client_profiles.relationship, '{}'::jsonb) || coalesce(excluded.relationship, '{}'::jsonb) else pilotage_client_profiles.relationship end,
    source_meta = case when v_patch ? 'source_meta' then coalesce(pilotage_client_profiles.source_meta, '{}'::jsonb) || coalesce(excluded.source_meta, '{}'::jsonb) else pilotage_client_profiles.source_meta end,
    client_knowledge = case when v_patch ? 'client_knowledge' then coalesce(pilotage_client_profiles.client_knowledge, '{}'::jsonb) || coalesce(excluded.client_knowledge, '{}'::jsonb) else pilotage_client_profiles.client_knowledge end,
    honoraires = case when v_patch ? 'honoraires' then coalesce(pilotage_client_profiles.honoraires, '{}'::jsonb) || coalesce(excluded.honoraires, '{}'::jsonb) else pilotage_client_profiles.honoraires end,
    updated_by = v_user_id,
    updated_at = now();

  return jsonb_build_object('client_id', p_client_id, 'portefeuille_id', p_portefeuille_id, 'client_data', v_saved_data, 'saved', true);
end;
$$;

revoke all on function public.novacab_sync_client_profile(text, text, jsonb, jsonb) from public;
grant execute on function public.novacab_sync_client_profile(text, text, jsonb, jsonb) to authenticated;

comment on function public.novacab_sync_client_profile(text, text, jsonb, jsonb) is
'Enregistre dans une seule transaction le JSON maître du dossier et les champs partagés du profil. SECURITY INVOKER pour conserver les contrôles RLS.';


-- Active la diffusion Realtime des deux tables communes lorsque la publication
-- Supabase standard existe. Opération idempotente : aucune table n'est ajoutée deux fois.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='clients') then
      execute 'alter publication supabase_realtime add table public.clients';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pilotage_client_profiles') then
      execute 'alter publication supabase_realtime add table public.pilotage_client_profiles';
    end if;
  else
    raise notice 'Publication supabase_realtime absente : activer Realtime manuellement avant les tests de synchronisation.';
  end if;
end;
$$;
