-- Facturation électronique : synchronisation automatique Novacab -> Novacab Process.
-- Les champs source_* sont alimentés exclusivement depuis clients.data.facturationElectronique.
-- Les champs de suivi administratif existants restent indépendants et modifiables par les admins.
-- Aucun champ acces (URL, identifiant, mot de passe) n'est copié.

alter table public.pilotage_fe_followup
  add column if not exists source_fe_active boolean,
  add column if not exists source_mandate_authorized boolean,
  add column if not exists source_pa_name text,
  add column if not exists source_pa_chosen_by text,
  add column if not exists source_directory_registered boolean,
  add column if not exists source_directory_details text,
  add column if not exists source_setup_cost text,
  add column if not exists source_updated_at timestamptz;

-- Le trigger système n'a pas de session utilisateur : created_by_user_id doit accepter NULL.
alter table public.pilotage_fe_followup alter column created_by_user_id drop not null;

create or replace function public.process_fe_is_admin(p_portefeuille_id text)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and t.portefeuille_id::text = p_portefeuille_id
      and lower(coalesce(t.statut, 'actif')) = 'actif'
      and (
        lower(coalesce(t.role::text, '')) in ('admin','super_admin')
        or exists (
          select 1 from jsonb_array_elements_text(
            case when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles) else '[]'::jsonb end
          ) r(role_name)
          where lower(r.role_name) in ('admin','super_admin')
        )
      )
  );
$$;
revoke all on function public.process_fe_is_admin(text) from public, anon;
grant execute on function public.process_fe_is_admin(text) to authenticated;

-- Lecture pour les membres actifs du portefeuille ; écriture administrative réservée aux admins.
drop policy if exists pilotage_fe_followup_insert on public.pilotage_fe_followup;
drop policy if exists pilotage_fe_followup_update on public.pilotage_fe_followup;
drop policy if exists pilotage_fe_followup_delete on public.pilotage_fe_followup;
create policy pilotage_fe_followup_insert on public.pilotage_fe_followup for insert to authenticated
  with check (
    created_by_user_id = auth.uid()
    and public.process_fe_is_admin(portefeuille_id)
    and exists(select 1 from public.clients c where c.id::text = client_id and c.portefeuille_id::text = portefeuille_id)
  );
create policy pilotage_fe_followup_update on public.pilotage_fe_followup for update to authenticated
  using (public.process_fe_is_admin(portefeuille_id))
  with check (public.process_fe_is_admin(portefeuille_id));
create policy pilotage_fe_followup_delete on public.pilotage_fe_followup for delete to authenticated
  using (public.process_fe_is_admin(portefeuille_id));

create or replace function public.process_sync_fe_from_novacab()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fe jsonb;
  v_active boolean;
  v_mandate boolean;
  v_registered boolean;
begin
  if tg_op = 'UPDATE' and new.data is not distinct from old.data and new.portefeuille_id is not distinct from old.portefeuille_id then
    return new;
  end if;
  v_fe := coalesce(new.data->'facturationElectronique', '{}'::jsonb);
  v_active := case when jsonb_typeof(v_fe->'actif') = 'boolean' then (v_fe->>'actif')::boolean else null end;
  v_mandate := case when jsonb_typeof(v_fe->'mandatAutoriseCabinet') = 'boolean' then (v_fe->>'mandatAutoriseCabinet')::boolean else null end;
  v_registered := case when jsonb_typeof(v_fe->'inscritAnnuaire') = 'boolean' then (v_fe->>'inscritAnnuaire')::boolean else null end;

  insert into public.pilotage_fe_followup (
    portefeuille_id, client_id, created_by_user_id,
    source_fe_active, source_mandate_authorized, source_pa_name,
    source_pa_chosen_by, source_directory_registered, source_directory_details,
    source_setup_cost, source_updated_at
  ) values (
    new.portefeuille_id::text, new.id::text, null,
    v_active, v_mandate, nullif(trim(v_fe->>'plateforme'), ''),
    nullif(trim(v_fe->>'plateformeChoisiePar'), ''), v_registered,
    nullif(trim(v_fe->>'annuaireDetails'), ''),
    nullif(trim(v_fe->>'coutMiseEnPlace'), ''), now()
  )
  on conflict (portefeuille_id, client_id) do update set
    source_fe_active = excluded.source_fe_active,
    source_mandate_authorized = excluded.source_mandate_authorized,
    source_pa_name = excluded.source_pa_name,
    source_pa_chosen_by = excluded.source_pa_chosen_by,
    source_directory_registered = excluded.source_directory_registered,
    source_directory_details = excluded.source_directory_details,
    source_setup_cost = excluded.source_setup_cost,
    source_updated_at = excluded.source_updated_at;
  return new;
end;
$$;
revoke all on function public.process_sync_fe_from_novacab() from public, anon, authenticated;

drop trigger if exists trg_process_sync_fe_from_novacab on public.clients;
create trigger trg_process_sync_fe_from_novacab
after insert or update on public.clients
for each row execute function public.process_sync_fe_from_novacab();

-- Reprise initiale : crée les lignes de suivi pour tous les clients déjà présents.
do $$
declare r record;
begin
  for r in select id, portefeuille_id, data from public.clients loop
    insert into public.pilotage_fe_followup (
      portefeuille_id, client_id, created_by_user_id,
      source_fe_active, source_mandate_authorized, source_pa_name,
      source_pa_chosen_by, source_directory_registered, source_directory_details,
      source_setup_cost, source_updated_at
    ) values (
      r.portefeuille_id::text, r.id::text, null,
      case when jsonb_typeof(r.data->'facturationElectronique'->'actif') = 'boolean' then (r.data->'facturationElectronique'->>'actif')::boolean else null end,
      case when jsonb_typeof(r.data->'facturationElectronique'->'mandatAutoriseCabinet') = 'boolean' then (r.data->'facturationElectronique'->>'mandatAutoriseCabinet')::boolean else null end,
      nullif(trim(r.data->'facturationElectronique'->>'plateforme'), ''),
      nullif(trim(r.data->'facturationElectronique'->>'plateformeChoisiePar'), ''),
      case when jsonb_typeof(r.data->'facturationElectronique'->'inscritAnnuaire') = 'boolean' then (r.data->'facturationElectronique'->>'inscritAnnuaire')::boolean else null end,
      nullif(trim(r.data->'facturationElectronique'->>'annuaireDetails'), ''),
      nullif(trim(r.data->'facturationElectronique'->>'coutMiseEnPlace'), ''), now()
    ) on conflict (portefeuille_id, client_id) do update set
      source_fe_active = excluded.source_fe_active,
      source_mandate_authorized = excluded.source_mandate_authorized,
      source_pa_name = excluded.source_pa_name,
      source_pa_chosen_by = excluded.source_pa_chosen_by,
      source_directory_registered = excluded.source_directory_registered,
      source_directory_details = excluded.source_directory_details,
      source_setup_cost = excluded.source_setup_cost,
      source_updated_at = excluded.source_updated_at;
  end loop;
end $$;
