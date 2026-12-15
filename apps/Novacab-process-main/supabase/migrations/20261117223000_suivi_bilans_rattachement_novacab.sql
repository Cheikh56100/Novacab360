-- Suivi des dépôts de bilans : rattachement au référentiel Novacab existant.
-- Aucun client n'est créé depuis le classeur Excel. Migration additive et rejouable.

alter table public.pilotage_depots_bilans
  add column if not exists client_id text;

create unique index if not exists pilotage_depots_bilans_portfolio_client_unique
  on public.pilotage_depots_bilans(portefeuille_id, client_id)
  where client_id is not null;

-- Un dossier de suivi par fiche client Novacab déjà existante.
-- DO NOTHING protège toutes les fiches déjà liées ou enrichies manuellement.
insert into public.pilotage_depots_bilans (
  portefeuille_id, source_key, client_id, client_name, dossier_number, account_number,
  expert_name, cdm, collaborator_name, closing_date, source_data, operational_data,
  created_at, updated_at
)
select
  c.portefeuille_id::text,
  'novacab-client-' || c.id::text,
  c.id::text,
  coalesce(nullif(trim(c.data->>'nom'),''), nullif(trim(c.data->>'raisonSociale'),''), 'Dossier sans dénomination'),
  coalesce(nullif(trim(c.data->>'nDossier'),''), nullif(trim(c.data->>'numeroDossier'),''), nullif(trim(c.data->>'n_dossier'),'')),
  coalesce(nullif(trim(c.data->>'nCompte'),''), nullif(trim(c.data->>'numeroCompte'),''), nullif(trim(c.data->>'n_compte'),'')),
  nullif(trim(c.data->>'expert'),''),
  coalesce(nullif(trim(c.data->>'chefMission'),''), nullif(trim(c.data->>'directeurMission'),'')),
  coalesce(nullif(trim(c.data->>'collab'),''), nullif(trim(c.data->>'collaborateur'),'')),
  case when coalesce(c.data->>'dateCloture','') ~ '^\d{4}-\d{2}-\d{2}$' then (c.data->>'dateCloture')::date else null end,
  jsonb_build_object('novacab_client_id', c.id::text, 'novacab_source', true),
  jsonb_build_object('link_source','referentiel_novacab'), now(), now()
from public.clients c
where c.portefeuille_id is not null
on conflict (portefeuille_id, client_id) where client_id is not null do nothing;

-- Récupérer les compléments déjà importés auparavant, sans écraser les valeurs Process.
with unique_linked_names as (
  select portefeuille_id, lower(trim(client_name)) as normalized_name, min(id) as linked_id
  from public.pilotage_depots_bilans where client_id is not null
  group by portefeuille_id, lower(trim(client_name)) having count(*)=1
), old_rows as (
  select distinct on (portefeuille_id, lower(trim(client_name))) *
  from public.pilotage_depots_bilans
  where client_id is null
  order by portefeuille_id, lower(trim(client_name)), imported_at desc nulls last
)
update public.pilotage_depots_bilans linked set
  dossier_number=coalesce(linked.dossier_number, old.dossier_number),
  account_number=coalesce(linked.account_number, old.account_number),
  closing_date=coalesce(linked.closing_date, old.closing_date),
  expert_name=coalesce(linked.expert_name, old.expert_name),
  cdm=coalesce(linked.cdm, old.cdm),
  collaborator_name=coalesce(linked.collaborator_name, old.collaborator_name),
  bilan_mensualise=coalesce(linked.bilan_mensualise, old.bilan_mensualise),
  bilan_ht_annuel=coalesce(linked.bilan_ht_annuel, old.bilan_ht_annuel),
  bilan_ttc_annuel=coalesce(linked.bilan_ttc_annuel, old.bilan_ttc_annuel),
  paie_ht_annuel=coalesce(linked.paie_ht_annuel, old.paie_ht_annuel),
  paie_ttc_annuel=coalesce(linked.paie_ttc_annuel, old.paie_ttc_annuel),
  source_data=coalesce(linked.source_data,'{}'::jsonb) || jsonb_build_object('legacy_excel',coalesce(old.source_data,'{}'::jsonb)),
  operational_data=coalesce(linked.operational_data,'{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
    'bilan_paye', coalesce(linked.operational_data->'bilan_paye',old.operational_data->'bilan_paye'),
    'remaining_to_pay', coalesce(linked.operational_data->'remaining_to_pay',old.operational_data->'remaining_to_pay'),
    'ag_paid', coalesce(linked.operational_data->'ag_paid',old.operational_data->'ag_paid'),
    'formalities_paid', coalesce(linked.operational_data->'formalities_paid',old.operational_data->'formalities_paid'),
    'notes', coalesce(linked.operational_data->'notes',old.operational_data->'notes')
  ))
from old_rows old
join unique_linked_names unique_name on unique_name.portefeuille_id=old.portefeuille_id
  and unique_name.normalized_name=lower(trim(old.client_name))
where linked.id=unique_name.linked_id;

-- Transférer l'historique des anciens enregistrements Excel vers la fiche Novacab
-- correspondante, uniquement en cas de raison sociale strictement identique.
-- Les exercices déjà présents sur la fiche cible sont conservés.
insert into public.pilotage_depots_bilans_exercices (
  portefeuille_id, dossier_id, exercise_year, bilan_sorti, sortie_date, tdfc_ok,
  ag_drafted, deposit_date, notes, created_by, updated_by, created_at, updated_at
)
select linked.portefeuille_id, linked.id, old_ex.exercise_year, old_ex.bilan_sorti,
  old_ex.sortie_date, old_ex.tdfc_ok, old_ex.ag_drafted, old_ex.deposit_date,
  old_ex.notes, old_ex.created_by, old_ex.updated_by, old_ex.created_at, old_ex.updated_at
from public.pilotage_depots_bilans_exercices old_ex
join public.pilotage_depots_bilans old_row on old_row.id=old_ex.dossier_id and old_row.client_id is null
join (select portefeuille_id, lower(trim(client_name)) as normalized_name, min(id) as linked_id
  from public.pilotage_depots_bilans where client_id is not null
  group by portefeuille_id, lower(trim(client_name)) having count(*)=1) unique_name
  on unique_name.portefeuille_id=old_row.portefeuille_id
  and unique_name.normalized_name=lower(trim(old_row.client_name))
join public.pilotage_depots_bilans linked on linked.id=unique_name.linked_id
on conflict (dossier_id, exercise_year) do nothing;

-- Les utilisateurs ne voient que les dossiers auxquels la RLS Novacab leur donne accès.
drop policy if exists pilotage_depots_bilans_select on public.pilotage_depots_bilans;
create policy pilotage_depots_bilans_select on public.pilotage_depots_bilans
for select to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id)
  and exists(select 1 from public.clients c where c.id::text=pilotage_depots_bilans.client_id
    and c.portefeuille_id::text=pilotage_depots_bilans.portefeuille_id)
);

drop policy if exists pilotage_depots_bilans_exercices_select on public.pilotage_depots_bilans_exercices;
create policy pilotage_depots_bilans_exercices_select on public.pilotage_depots_bilans_exercices
for select to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id)
  and exists(select 1 from public.pilotage_depots_bilans b
    join public.clients c on c.id::text=b.client_id
    where b.id=pilotage_depots_bilans_exercices.dossier_id
      and c.portefeuille_id::text=pilotage_depots_bilans_exercices.portefeuille_id)
);
