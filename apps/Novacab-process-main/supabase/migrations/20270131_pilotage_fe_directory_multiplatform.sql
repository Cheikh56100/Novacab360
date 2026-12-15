-- Novacab Process 0.6.284 / Novacab Compta 0.6.107
-- Qualification du périmètre FE, plateformes multiples et socle d'historisation des vérifications d'annuaire.
-- Cette migration ne déclenche PAS d'appel à l'annuaire officiel : les habilitations/API AIFE restent à obtenir.

begin;

alter table public.pilotage_fe_followup
  add column if not exists pa_platforms jsonb not null default '[]'::jsonb,
  add column if not exists fe_scope_status text not null default 'to_qualify',
  add column if not exists fe_scope_reason text,
  add column if not exists directory_status text not null default 'not_checked',
  add column if not exists directory_checked_at date,
  add column if not exists directory_source text;

alter table public.pilotage_fe_followup
  drop constraint if exists pilotage_fe_followup_pa_platforms_array_chk,
  add constraint pilotage_fe_followup_pa_platforms_array_chk check (jsonb_typeof(pa_platforms) = 'array'),
  drop constraint if exists pilotage_fe_followup_fe_scope_status_chk,
  add constraint pilotage_fe_followup_fe_scope_status_chk check (fe_scope_status in ('concerned','not_concerned','to_qualify')),
  drop constraint if exists pilotage_fe_followup_directory_status_chk,
  add constraint pilotage_fe_followup_directory_status_chk check (directory_status in ('active','future','absent','not_checked','error'));

comment on column public.pilotage_fe_followup.pa_platforms is 'Liste des plateformes agréées du dossier : objets {name, usage}; usage = reception, emission ou both.';
comment on column public.pilotage_fe_followup.fe_scope_status is 'Qualification du dossier au regard de la réforme FE. Valeur par défaut to_qualify, jamais déduite du seul SIREN.';
comment on column public.pilotage_fe_followup.fe_scope_reason is 'Justification de la qualification ou de la non-qualification FE.';
comment on column public.pilotage_fe_followup.directory_status is 'Dernier résultat de vérification officielle/partenaire : active, future, absent, not_checked ou error.';
comment on column public.pilotage_fe_followup.directory_source is 'Source technique ayant confirmé le dernier résultat (AIFE ou plateforme partenaire).';

create table if not exists public.pilotage_fe_directory_checks (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  siren text,
  siret text,
  status text not null check (status in ('active','future','absent','not_checked','error')),
  source text not null,
  checked_at timestamptz not null default now(),
  checked_by_user_id uuid default auth.uid(),
  external_reference text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint pilotage_fe_directory_checks_client_fk foreign key (portefeuille_id, client_id)
    references public.pilotage_fe_followup (portefeuille_id, client_id) on delete cascade
);

create index if not exists pilotage_fe_directory_checks_client_idx
  on public.pilotage_fe_directory_checks (portefeuille_id, client_id, checked_at desc);

alter table public.pilotage_fe_directory_checks enable row level security;
drop policy if exists pilotage_fe_directory_checks_read on public.pilotage_fe_directory_checks;
drop policy if exists pilotage_fe_directory_checks_insert on public.pilotage_fe_directory_checks;
drop policy if exists pilotage_fe_directory_checks_update on public.pilotage_fe_directory_checks;
drop policy if exists pilotage_fe_directory_checks_delete on public.pilotage_fe_directory_checks;

create policy pilotage_fe_directory_checks_read
on public.pilotage_fe_directory_checks for select to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
      and t.portefeuille_id::text = pilotage_fe_directory_checks.portefeuille_id
  )
);

-- Les résultats de l'annuaire et les journaux de vérification ne sont pas modifiables
-- depuis le navigateur. Seul un connecteur serveur (service_role) pourra les écrire.
revoke insert, update, delete on public.pilotage_fe_directory_checks from authenticated;
grant select on public.pilotage_fe_directory_checks to authenticated;

-- Renforce l'isolement dossier/portefeuille lors des modifications, sans réintroduire
-- de restriction au rôle administrateur : tous les membres actifs du portefeuille restent autorisés.
drop policy if exists pilotage_fe_followup_update on public.pilotage_fe_followup;
create policy pilotage_fe_followup_update
on public.pilotage_fe_followup for update to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
      and t.portefeuille_id::text = pilotage_fe_followup.portefeuille_id
  )
)
with check (
  (
    public.is_super_admin()
    or exists (
      select 1 from public.team t
      where t.auth_user_id = auth.uid()
        and coalesce(t.statut, 'actif') = 'actif'
        and t.portefeuille_id::text = pilotage_fe_followup.portefeuille_id
    )
  )
  and exists (
    select 1 from public.clients c
    where c.id::text = pilotage_fe_followup.client_id
      and c.portefeuille_id::text = pilotage_fe_followup.portefeuille_id
  )
);

-- Les membres actifs conservent l'édition des champs de suivi métier, mais pas des
-- résultats de vérification officielle. Les colonnes annuaire restent réservées au serveur.
revoke insert, update on public.pilotage_fe_followup from authenticated;
grant select on public.pilotage_fe_followup to authenticated;
grant insert (
  portefeuille_id, client_id, diagnostic_done, diagnostic_at, software_in_place, software_name,
  pa_name, pa_platforms, pa_chosen_by_client, pa_registered, pa_registered_at, opco_name,
  opco_budget, opco_account_opened, entity, client_code, team_name, sector, naf_code,
  legal_form, pa_approved, software_name_secondary, quadra_myunisoft, opco_account,
  notes, fe_scope_status, fe_scope_reason, updated_by_user_id
) on public.pilotage_fe_followup to authenticated;
grant update (
  portefeuille_id, client_id, diagnostic_done, diagnostic_at, software_in_place, software_name,
  pa_name, pa_platforms, pa_chosen_by_client, pa_registered, pa_registered_at, opco_name,
  opco_budget, opco_account_opened, entity, client_code, team_name, sector, naf_code,
  legal_form, pa_approved, software_name_secondary, quadra_myunisoft, opco_account,
  notes, fe_scope_status, fe_scope_reason, updated_by_user_id
) on public.pilotage_fe_followup to authenticated;

notify pgrst, 'reload schema';
commit;
