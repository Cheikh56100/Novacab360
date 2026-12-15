-- Suivi des dépôts de bilans : dossier unique + historique des exercices.
-- Compatible avec les variantes précédentes où portefeuille_id a été créé en UUID.

create table if not exists public.pilotage_depots_bilans (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  source_key text not null,
  client_id text,
  client_name text not null,
  dossier_number text,
  account_number text,
  closing_date date,
  cdm text,
  collaborator_fr text,
  collaborator_tg text,
  source_row integer,
  source_data jsonb not null default '{}'::jsonb,
  operational_data jsonb not null default '{}'::jsonb,
  imported_from text,
  imported_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pilotage_depots_bilans_source_unique unique (portefeuille_id, source_key)
);

-- Supprimer les politiques dépendantes avant tout changement de type.
do $$ declare p record; begin
  if to_regclass('public.pilotage_depots_bilans') is not null then
    for p in select policyname from pg_policies where schemaname='public' and tablename='pilotage_depots_bilans' loop
      execute format('drop policy %I on public.pilotage_depots_bilans',p.policyname);
    end loop;
  end if;
end $$;

alter table public.pilotage_depots_bilans
  alter column portefeuille_id type text using portefeuille_id::text;

alter table public.pilotage_depots_bilans
  add column if not exists client_id text;

-- Un dossier de suivi est rattaché à une fiche clients Novacab existante.
-- La clé unique empêche de créer deux suivis pour la même société et le même portefeuille.
create unique index if not exists pilotage_depots_bilans_portfolio_client_unique
  on public.pilotage_depots_bilans(portefeuille_id, client_id)
  where client_id is not null;

alter table public.pilotage_depots_bilans
  add column if not exists expert_name text,
  add column if not exists collaborator_name text,
  add column if not exists bilan_mensualise text,
  add column if not exists bilan_ht_annuel numeric(14,2),
  add column if not exists bilan_ttc_annuel numeric(14,2),
  add column if not exists paie_ht_annuel numeric(14,2),
  add column if not exists paie_ttc_annuel numeric(14,2);

-- Reprise des informations directement présentes dans le classeur source.
update public.pilotage_depots_bilans set
  bilan_mensualise = coalesce(bilan_mensualise, nullif(source_data->>'bilan_mensualise','')),
  bilan_ht_annuel = coalesce(bilan_ht_annuel, case when coalesce(source_data->>'bilan_plus_ag_ht','') ~ '^[-+]?[0-9]+([.,][0-9]+)?$' then replace(source_data->>'bilan_plus_ag_ht',',','.')::numeric end),
  bilan_ttc_annuel = coalesce(bilan_ttc_annuel, case when coalesce(source_data->>'bilan_plus_ag_ttc','') ~ '^[-+]?[0-9]+([.,][0-9]+)?$' then replace(source_data->>'bilan_plus_ag_ttc',',','.')::numeric end),
  collaborator_name = coalesce(collaborator_name,
    case
      when nullif(trim(source_data->>'collab_fr'),'') is not null and trim(source_data->>'collab_fr') not in ('0','#REF!','#N/A')
       and (nullif(trim(source_data->>'collab_tg'),'') is null or trim(source_data->>'collab_tg') in ('0','#REF!','#N/A') or lower(trim(source_data->>'collab_fr'))=lower(trim(source_data->>'collab_tg'))) then trim(source_data->>'collab_fr')
      when nullif(trim(source_data->>'collab_tg'),'') is not null and trim(source_data->>'collab_tg') not in ('0','#REF!','#N/A')
       and (nullif(trim(source_data->>'collab_fr'),'') is null or trim(source_data->>'collab_fr') in ('0','#REF!','#N/A')) then trim(source_data->>'collab_tg')
      else null end
  );

-- Reprendre les règlements/commentaires du classeur sans écraser une valeur déjà modifiée dans Novacab.
update public.pilotage_depots_bilans set operational_data = coalesce(operational_data,'{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
  'bilan_paye', coalesce(operational_data->'bilan_paye', case when coalesce(source_data->>'bilan_paye','') ~ '^[-+]?[0-9]+([.,][0-9]+)?$' then to_jsonb(replace(source_data->>'bilan_paye',',','.')::numeric) end),
  'remaining_to_pay', coalesce(operational_data->'remaining_to_pay', case when coalesce(source_data->>'restant_a_payer','') ~ '^[-+]?[0-9]+([.,][0-9]+)?$' then to_jsonb(replace(source_data->>'restant_a_payer',',','.')::numeric) end),
  'ag_paid', coalesce(nullif(operational_data->>'ag_paid',''), nullif(source_data->>'ag_payees','')),
  'formalities_paid', coalesce(nullif(operational_data->>'formalities_paid',''), nullif(source_data->>'formalite_payees','')),
  'notes', coalesce(nullif(operational_data->>'notes',''), nullif(source_data->>'commentaire',''))
));

-- Les lignes avec deux collaborateurs différents restent explicitement à arbitrer.
update public.pilotage_depots_bilans set operational_data = coalesce(operational_data,'{}'::jsonb) || jsonb_build_object(
  'assignment_review_required', true,
  'collaborator_candidates', jsonb_build_array(trim(source_data->>'collab_fr'), trim(source_data->>'collab_tg'))
)
where nullif(trim(source_data->>'collab_fr'),'') is not null
  and trim(source_data->>'collab_fr') not in ('0','#REF!','#N/A')
  and nullif(trim(source_data->>'collab_tg'),'') is not null
  and trim(source_data->>'collab_tg') not in ('0','#REF!','#N/A')
  and lower(trim(source_data->>'collab_fr')) <> lower(trim(source_data->>'collab_tg'));

-- Initialisation depuis le référentiel clients Novacab : aucune société n'est créée depuis Excel.
-- Les lignes déjà reliées ou enrichies ne sont jamais écrasées.
insert into public.pilotage_depots_bilans (
  portefeuille_id, source_key, client_id, client_name, expert_name, cdm,
  collaborator_name, closing_date, source_data, operational_data, created_at, updated_at
)
select
  c.portefeuille_id::text,
  'novacab-client-' || c.id::text,
  c.id::text,
  coalesce(nullif(trim(c.data->>'nom'),''), nullif(trim(c.data->>'raisonSociale'),''), 'Dossier sans dénomination'),
  nullif(trim(c.data->>'expert'),''),
  coalesce(nullif(trim(c.data->>'chefMission'),''), nullif(trim(c.data->>'directeurMission'),'')),
  coalesce(nullif(trim(c.data->>'collab'),''), nullif(trim(c.data->>'collaborateur'),'')),
  case when coalesce(c.data->>'dateCloture','') ~ '^\d{4}-\d{2}-\d{2}$' then (c.data->>'dateCloture')::date else null end,
  jsonb_build_object('novacab_client_id', c.id::text, 'novacab_source', true),
  jsonb_build_object('link_source','referentiel_novacab'), now(), now()
from public.clients c
where c.portefeuille_id is not null
on conflict (portefeuille_id, client_id) where client_id is not null do nothing;

create table if not exists public.pilotage_depots_bilans_exercices (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  dossier_id uuid not null references public.pilotage_depots_bilans(id) on delete cascade,
  exercise_year integer not null check (exercise_year between 1900 and 2200),
  bilan_sorti boolean,
  sortie_date date,
  tdfc_ok text,
  ag_drafted text,
  deposit_date date,
  notes text,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pilotage_depots_bilans_exercice_unique unique (dossier_id, exercise_year)
);

-- Re-rattacher les exercices déjà saisis sur d'anciennes lignes Excel aux fiches Novacab.
-- On ne fusionne que les raisons sociales strictement identiques et on conserve l'exercice existant en cas de doublon.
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

create index if not exists pilotage_depots_bilans_portfolio_client_idx on public.pilotage_depots_bilans(portefeuille_id, client_name);
create index if not exists pilotage_depots_bilans_exercices_portfolio_year_idx on public.pilotage_depots_bilans_exercices(portefeuille_id, exercise_year desc, bilan_sorti);
create index if not exists pilotage_depots_bilans_exercices_dossier_idx on public.pilotage_depots_bilans_exercices(dossier_id, exercise_year desc);

-- Rejouable : retirer les anciennes politiques de la table d'exercices avant recréation.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='pilotage_depots_bilans_exercices' loop
    execute format('drop policy %I on public.pilotage_depots_bilans_exercices',p.policyname);
  end loop;
end $$;

-- Importer uniquement les états explicitement présents dans la source ; ne pas inventer de NON.
insert into public.pilotage_depots_bilans_exercices(portefeuille_id,dossier_id,exercise_year,bilan_sorti,tdfc_ok,ag_drafted,created_by,updated_by)
select b.portefeuille_id,b.id,extract(year from b.closing_date)::integer,
  case
    when lower(coalesce(b.source_data->>'avancement_bilan','')) in ('bilan terminer','bilan terminé','ok') then true
    when lower(coalesce(b.source_data->>'bilan_terminer','')) in ('ok','terminer','terminé','termine','fini','finalisé','finalise') then true
    when lower(coalesce(b.source_data->>'depose_avec_attestation','')) in ('1','oui','ok','true') then true
    when lower(coalesce(b.source_data->>'bilan_en_retard',''))='retard' then false
    else null
  end,
  case when lower(coalesce(b.source_data->>'tdfc_ok','')) in ('1','oui','ok','true') then 'Oui' when lower(coalesce(b.source_data->>'tdfc_ok','')) in ('0','non','false') then 'Non' else null end,
  case when lower(coalesce(b.source_data->>'ag_rediges','')) in ('1','oui','ok','true') then 'Oui' when lower(coalesce(b.source_data->>'ag_rediges','')) in ('0','non','false') then 'Non' else null end,
  b.created_by,b.updated_by
from public.pilotage_depots_bilans b
where b.closing_date is not null
  and (lower(coalesce(b.source_data->>'avancement_bilan','')) in ('bilan terminer','bilan terminé','ok')
    or lower(coalesce(b.source_data->>'bilan_terminer','')) in ('ok','terminer','terminé','termine','fini','finalisé','finalise')
    or lower(coalesce(b.source_data->>'depose_avec_attestation','')) in ('1','oui','ok','true')
    or lower(coalesce(b.source_data->>'bilan_en_retard',''))='retard'
    or lower(coalesce(b.source_data->>'tdfc_ok','')) in ('1','oui','ok','true')
    or lower(coalesce(b.source_data->>'ag_rediges','')) in ('1','oui','ok','true'))
on conflict (dossier_id,exercise_year) do nothing;

alter table public.pilotage_depots_bilans enable row level security;
alter table public.pilotage_depots_bilans_exercices enable row level security;
revoke all on public.pilotage_depots_bilans from anon;
revoke all on public.pilotage_depots_bilans_exercices from anon;
grant select,insert,update,delete on public.pilotage_depots_bilans to authenticated;
grant select,insert,update,delete on public.pilotage_depots_bilans_exercices to authenticated;

create policy pilotage_depots_bilans_select on public.pilotage_depots_bilans for select to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id)
  and exists(select 1 from public.clients c where c.id::text=pilotage_depots_bilans.client_id
    and c.portefeuille_id::text=pilotage_depots_bilans.portefeuille_id)
);
create policy pilotage_depots_bilans_insert_admin on public.pilotage_depots_bilans for insert to authenticated with check (
  created_by=auth.uid() and updated_by=auth.uid() and exists(select 1 from public.team t
    where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin'))))
);
create policy pilotage_depots_bilans_update_admin on public.pilotage_depots_bilans for update to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin'))))
) with check (updated_by=auth.uid() and exists(select 1 from public.team t
    where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin')))));
create policy pilotage_depots_bilans_delete_admin on public.pilotage_depots_bilans for delete to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin'))))
);

create policy pilotage_depots_bilans_exercices_select on public.pilotage_depots_bilans_exercices for select to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id)
  and exists(select 1 from public.pilotage_depots_bilans b join public.clients c on c.id::text=b.client_id
    where b.id=pilotage_depots_bilans_exercices.dossier_id and c.portefeuille_id::text=pilotage_depots_bilans_exercices.portefeuille_id)
);
create policy pilotage_depots_bilans_exercices_insert_admin on public.pilotage_depots_bilans_exercices for insert to authenticated with check (
  created_by=auth.uid() and updated_by=auth.uid() and exists(select 1 from public.team t
    where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin'))))
);
create policy pilotage_depots_bilans_exercices_update_admin on public.pilotage_depots_bilans_exercices for update to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin'))))
) with check (updated_by=auth.uid() and exists(select 1 from public.team t
    where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin')))));
create policy pilotage_depots_bilans_exercices_delete_admin on public.pilotage_depots_bilans_exercices for delete to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
    and t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id
    and (lower(coalesce(t.role,'')) in ('admin','super_admin') or exists(select 1 from unnest(coalesce(t.roles,array[]::text[])) as roles(role_name) where lower(roles.role_name) in ('admin','super_admin'))))
);
