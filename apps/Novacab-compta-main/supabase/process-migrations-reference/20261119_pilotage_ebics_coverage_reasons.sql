-- Suivi de l'absence d'EBICS par dossier client actif.
-- Les raisons sont indépendantes des procédures bancaires et conservées même si une banque est ajoutée ultérieurement.
create table if not exists public.pilotage_ebics_coverage (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  reason text not null check (reason in ('no_bank_account','client_documents','account_opening','bank_setup','bank_unavailable','client_refusal','other')),
  comment text not null default '',
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, client_id),
  check (reason <> 'other' or length(btrim(comment)) > 0)
);

create index if not exists pilotage_ebics_coverage_portfolio_idx
  on public.pilotage_ebics_coverage(portefeuille_id, reason);

alter table public.pilotage_ebics_coverage enable row level security;

drop policy if exists pilotage_ebics_coverage_select on public.pilotage_ebics_coverage;
create policy pilotage_ebics_coverage_select on public.pilotage_ebics_coverage
for select to authenticated
using (exists (
  select 1 from public.team tm
  where tm.auth_user_id=auth.uid()
    and coalesce(tm.statut,'actif')='actif'
    and (tm.role='super_admin' or tm.portefeuille_id::text=pilotage_ebics_coverage.portefeuille_id)
));

drop policy if exists pilotage_ebics_coverage_insert on public.pilotage_ebics_coverage;
create policy pilotage_ebics_coverage_insert on public.pilotage_ebics_coverage
for insert to authenticated
with check (
  updated_by=auth.uid()
  and exists (select 1 from public.clients c where c.id::text=pilotage_ebics_coverage.client_id and c.portefeuille_id::text=pilotage_ebics_coverage.portefeuille_id and lower(coalesce(c.data->>'statutDossier','actif'))='actif')
  and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id::text=pilotage_ebics_coverage.portefeuille_id))
);

drop policy if exists pilotage_ebics_coverage_update on public.pilotage_ebics_coverage;
create policy pilotage_ebics_coverage_update on public.pilotage_ebics_coverage
for update to authenticated
using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id::text=pilotage_ebics_coverage.portefeuille_id)))
with check (
  updated_by=auth.uid()
  and exists (select 1 from public.clients c where c.id::text=pilotage_ebics_coverage.client_id and c.portefeuille_id::text=pilotage_ebics_coverage.portefeuille_id and lower(coalesce(c.data->>'statutDossier','actif'))='actif')
  and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id::text=pilotage_ebics_coverage.portefeuille_id))
);

grant select, insert, update on public.pilotage_ebics_coverage to authenticated;
