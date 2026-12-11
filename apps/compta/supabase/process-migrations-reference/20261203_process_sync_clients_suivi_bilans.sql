-- Novacab Process 0.6.333
-- Répare le suivi des bilans : les dossiers du registre doivent être rattachés
-- automatiquement au suivi, y compris ceux créés après la migration initiale.

create or replace function public.pilotage_sync_suivi_bilans_clients()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_actor public.team%rowtype;
  v_inserted integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  select * into v_actor
  from public.team t
  where t.auth_user_id = auth.uid()
    and lower(coalesce(t.statut, 'actif')) = 'actif'
  order by t.created_at asc
  limit 1;

  if not found or v_actor.portefeuille_id is null then
    raise exception 'Membre Novacab actif ou portefeuille introuvable' using errcode = '42501';
  end if;

  insert into public.pilotage_depots_bilans (
    portefeuille_id, source_key, client_id, client_name, dossier_number, account_number,
    expert_name, cdm, collaborator_name, closing_date, source_data, operational_data,
    created_at, updated_at
  )
  select
    c.portefeuille_id::text,
    'novacab-client-' || c.id::text,
    c.id::text,
    coalesce(nullif(trim(c.data->>'nom'), ''), nullif(trim(c.data->>'raisonSociale'), ''), 'Dossier sans dénomination'),
    coalesce(nullif(trim(c.data->>'nDossier'), ''), nullif(trim(c.data->>'numeroDossier'), ''), nullif(trim(c.data->>'n_dossier'), '')),
    coalesce(nullif(trim(c.data->>'nCompte'), ''), nullif(trim(c.data->>'numeroCompte'), ''), nullif(trim(c.data->>'n_compte'), '')),
    nullif(trim(c.data->>'expert'), ''),
    coalesce(nullif(trim(c.data->>'chefMission'), ''), nullif(trim(c.data->>'directeurMission'), '')),
    coalesce(nullif(trim(c.data->>'collab'), ''), nullif(trim(c.data->>'collaborateur'), '')),
    case when coalesce(c.data->>'dateCloture', '') ~ '^\d{4}-\d{2}-\d{2}$'
      then (c.data->>'dateCloture')::date else null end,
    jsonb_build_object('novacab_client_id', c.id::text, 'novacab_source', true),
    jsonb_build_object('link_source', 'referentiel_novacab'), now(), now()
  from public.clients c
  where c.portefeuille_id::text = v_actor.portefeuille_id::text
  on conflict do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$function$;

revoke all on function public.pilotage_sync_suivi_bilans_clients() from public, anon;
grant execute on function public.pilotage_sync_suivi_bilans_clients() to authenticated;

-- Synchronisation immédiate à la création ou à la modification du référentiel.
create or replace function public.pilotage_ensure_suivi_bilan_for_client()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  if new.portefeuille_id is null then
    return new;
  end if;

  insert into public.pilotage_depots_bilans (
    portefeuille_id, source_key, client_id, client_name, dossier_number, account_number,
    expert_name, cdm, collaborator_name, closing_date, source_data, operational_data,
    created_at, updated_at
  ) values (
    new.portefeuille_id::text,
    'novacab-client-' || new.id::text,
    new.id::text,
    coalesce(nullif(trim(new.data->>'nom'), ''), nullif(trim(new.data->>'raisonSociale'), ''), 'Dossier sans dénomination'),
    coalesce(nullif(trim(new.data->>'nDossier'), ''), nullif(trim(new.data->>'numeroDossier'), ''), nullif(trim(new.data->>'n_dossier'), '')),
    coalesce(nullif(trim(new.data->>'nCompte'), ''), nullif(trim(new.data->>'numeroCompte'), ''), nullif(trim(new.data->>'n_compte'), '')),
    nullif(trim(new.data->>'expert'), ''),
    coalesce(nullif(trim(new.data->>'chefMission'), ''), nullif(trim(new.data->>'directeurMission'), '')),
    coalesce(nullif(trim(new.data->>'collab'), ''), nullif(trim(new.data->>'collaborateur'), '')),
    case when coalesce(new.data->>'dateCloture', '') ~ '^\d{4}-\d{2}-\d{2}$'
      then (new.data->>'dateCloture')::date else null end,
    jsonb_build_object('novacab_client_id', new.id::text, 'novacab_source', true),
    jsonb_build_object('link_source', 'referentiel_novacab'), now(), now()
  ) on conflict do nothing;

  return new;
end;
$function$;

revoke all on function public.pilotage_ensure_suivi_bilan_for_client() from public, anon, authenticated;
drop trigger if exists pilotage_clients_ensure_suivi_bilan on public.clients;
create trigger pilotage_clients_ensure_suivi_bilan
after insert or update of portefeuille_id, data on public.clients
for each row execute function public.pilotage_ensure_suivi_bilan_for_client();
