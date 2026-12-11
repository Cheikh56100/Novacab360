-- NOVACAB 360 : journal des changements du référentiel client.
-- La table clients reste la source de référence ; pilotage_client_profiles conserve
-- les informations structurées. Ce journal complète l'historique des affectations
-- et les événements de transition déjà existants.
begin;

create table if not exists public.pilotage_client_reference_history (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  source_table text not null check (source_table in ('clients','pilotage_client_profiles')),
  changed_fields text[] not null default '{}',
  previous_values jsonb not null default '{}'::jsonb,
  new_values jsonb not null default '{}'::jsonb,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text,
  changed_at timestamptz not null default now(),
  constraint pilotage_client_reference_history_fields_nonempty check (cardinality(changed_fields) > 0)
);

create index if not exists pilotage_client_reference_history_lookup_idx
  on public.pilotage_client_reference_history(portefeuille_id, client_id, changed_at desc);

alter table public.pilotage_client_reference_history enable row level security;
revoke all on public.pilotage_client_reference_history from public, anon, authenticated;
grant select on public.pilotage_client_reference_history to authenticated;

drop policy if exists pilotage_client_reference_history_read on public.pilotage_client_reference_history;
create policy pilotage_client_reference_history_read
  on public.pilotage_client_reference_history
  for select to authenticated
  using (
    public.pilotage_can_access_client_id(portefeuille_id, client_id)
    and exists (
      select 1 from public.team t
      where t.auth_user_id = auth.uid()
        and coalesce(t.statut, 'actif') = 'actif'
        and t.portefeuille_id::text = pilotage_client_reference_history.portefeuille_id
    )
  );

create or replace function public.pilotage_capture_client_reference_history()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old jsonb := '{}'::jsonb;
  v_new jsonb := '{}'::jsonb;
  v_fields text[];
  v_portefeuille_id text;
  v_client_id text;
  v_actor_name text;
begin
  if tg_table_name = 'clients' then
    if coalesce(old.data, '{}'::jsonb) is not distinct from coalesce(new.data, '{}'::jsonb) then
      return new;
    end if;
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v_old
    from jsonb_each(coalesce(old.data, '{}'::jsonb))
    where key = any(array[
      'nom','raisonSociale','siren','siret','formeJuridique','forme_juridique',
      'codeApe','code_ape','naf','activiteNaf','activite_naf','adresse','adresseSiege',
      'codePostal','ville','pays','email','telephone','siteWeb','statutDossier',
      'archiveDossier','dateSortie','collaborateur_id','collaborateurId','collab',
      'collaborateurAssistant_id','collaborateurAssistantId','collaborateurAssistant',
      'chefMission_id','chefMissionId','chefMission','directeurMission_id',
      'directeurMissionId','directeurMission'
    ]);
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v_new
    from jsonb_each(coalesce(new.data, '{}'::jsonb))
    where key = any(array[
      'nom','raisonSociale','siren','siret','formeJuridique','forme_juridique',
      'codeApe','code_ape','naf','activiteNaf','activite_naf','adresse','adresseSiege',
      'codePostal','ville','pays','email','telephone','siteWeb','statutDossier',
      'archiveDossier','dateSortie','collaborateur_id','collaborateurId','collab',
      'collaborateurAssistant_id','collaborateurAssistantId','collaborateurAssistant',
      'chefMission_id','chefMissionId','chefMission','directeurMission_id',
      'directeurMissionId','directeurMission'
    ]);
    v_portefeuille_id := new.portefeuille_id::text;
    v_client_id := new.id::text;
  elsif tg_table_name = 'pilotage_client_profiles' then
    v_old := jsonb_build_object(
      'legal', old.legal, 'activity', old.activity, 'leaders', old.leaders,
      'shareholders', old.shareholders, 'beneficial_owners', old.beneficial_owners,
      'contacts', old.contacts
    );
    v_new := jsonb_build_object(
      'legal', new.legal, 'activity', new.activity, 'leaders', new.leaders,
      'shareholders', new.shareholders, 'beneficial_owners', new.beneficial_owners,
      'contacts', new.contacts
    );
    v_portefeuille_id := new.portefeuille_id::text;
    v_client_id := new.client_id::text;
  else
    return new;
  end if;

  select array_agg(coalesce(o.key, n.key) order by coalesce(o.key, n.key)) into v_fields
  from jsonb_each(v_old) o
  full join jsonb_each(v_new) n using (key)
  where o.value is distinct from n.value;

  if coalesce(cardinality(v_fields), 0) = 0 then
    return new;
  end if;

  select t.nom into v_actor_name
  from public.team t
  where t.auth_user_id = auth.uid()
    and t.portefeuille_id::text = v_portefeuille_id
    and coalesce(t.statut, 'actif') = 'actif'
  order by t.id
  limit 1;

  insert into public.pilotage_client_reference_history (
    portefeuille_id, client_id, source_table, changed_fields,
    previous_values, new_values, actor_id, actor_name
  ) values (
    v_portefeuille_id, v_client_id, tg_table_name, v_fields,
    v_old, v_new, auth.uid(), v_actor_name
  );
  return new;
end;
$$;

revoke all on function public.pilotage_capture_client_reference_history() from public, anon, authenticated;

drop trigger if exists pilotage_clients_reference_history_capture on public.clients;
create trigger pilotage_clients_reference_history_capture
  after update of data on public.clients
  for each row execute function public.pilotage_capture_client_reference_history();

drop trigger if exists pilotage_client_profiles_reference_history_capture on public.pilotage_client_profiles;
create trigger pilotage_client_profiles_reference_history_capture
  after update of legal, activity, leaders, shareholders, beneficial_owners, contacts
  on public.pilotage_client_profiles
  for each row execute function public.pilotage_capture_client_reference_history();

comment on table public.pilotage_client_reference_history is
  'Journal des changements d’identité, activité, contacts, dirigeants, bénéficiaires effectifs et responsabilités du référentiel client NOVACAB 360. Lecture limitée au client et portefeuille autorisés.';

notify pgrst, 'reload schema';
commit;
