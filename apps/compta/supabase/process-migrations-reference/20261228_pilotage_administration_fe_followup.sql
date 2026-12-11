-- Novacab Process 0.6.84 — Passerelle « Administration » : suivi complémentaire de la facturation électronique.
-- Remplace les colonnes de suivi des tableaux Excel « SUIVIS LM FE » (diagnostic, logiciel de facturation,
-- plateforme agréée choisie / inscription, OPCO). L'état des lettres (envoyée / signée) reste dans
-- public.pilotage_engagement_letters (type 'facturation_electronique').
-- À appliquer après 20261227_pilotage_engagement_letters_tracking.sql. Migration additive.
--
-- SÉCURITÉ : aucun identifiant ni mot de passe de compte OPCO n'est stocké ici (colonnes « IDENTIFIANT OPCO »
-- et « MDP OPCO » des Excel volontairement non reprises). Seul l'état « compte OPCO ouvert » est suivi.

create table if not exists public.pilotage_fe_followup (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text not null,
  diagnostic_done boolean not null default false,
  diagnostic_at date,
  software_in_place boolean,               -- le client dispose-t-il d'un logiciel de facturation ? (null = non renseigné)
  software_name text,
  pa_name text,                            -- plateforme agréée choisie
  pa_registered boolean not null default false,   -- inscription à l'annuaire de la plateforme
  pa_registered_at date,
  opco_name text,
  opco_budget numeric(12,2),
  opco_account_opened boolean not null default false,
  idcc text,
  headcount integer check (headcount is null or headcount >= 0),
  notes text,
  created_by_user_id uuid not null default auth.uid(),
  updated_by_user_id uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pilotage_fe_followup_client_uk unique (portefeuille_id, client_id),
  constraint pilotage_fe_followup_pa_registered_chk check (not pa_registered or nullif(trim(coalesce(pa_name,'')),'') is not null)
);
create index if not exists pilotage_fe_followup_portfolio_idx on public.pilotage_fe_followup (portefeuille_id);

create or replace function public.pilotage_fe_followup_touch()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at := now();
  new.updated_by_user_id := auth.uid();
  return new;
end;
$$;
drop trigger if exists pilotage_fe_followup_touch_trg on public.pilotage_fe_followup;
create trigger pilotage_fe_followup_touch_trg
  before insert or update on public.pilotage_fe_followup
  for each row execute function public.pilotage_fe_followup_touch();

alter table public.pilotage_fe_followup enable row level security;
drop policy if exists pilotage_fe_followup_read on public.pilotage_fe_followup;
drop policy if exists pilotage_fe_followup_insert on public.pilotage_fe_followup;
drop policy if exists pilotage_fe_followup_update on public.pilotage_fe_followup;
drop policy if exists pilotage_fe_followup_delete on public.pilotage_fe_followup;

create policy pilotage_fe_followup_read on public.pilotage_fe_followup for select to authenticated
  using (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_fe_followup.portefeuille_id));

create policy pilotage_fe_followup_insert on public.pilotage_fe_followup for insert to authenticated
  with check (
    created_by_user_id = auth.uid()
    and (public.is_super_admin() or exists(select 1 from public.team t
      where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
        and t.portefeuille_id = pilotage_fe_followup.portefeuille_id))
    and exists(select 1 from public.clients c
      where c.id::text = pilotage_fe_followup.client_id and c.portefeuille_id::text = pilotage_fe_followup.portefeuille_id));

create policy pilotage_fe_followup_update on public.pilotage_fe_followup for update to authenticated
  using (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_fe_followup.portefeuille_id))
  with check (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_fe_followup.portefeuille_id));

create policy pilotage_fe_followup_delete on public.pilotage_fe_followup for delete to authenticated
  using (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_fe_followup.portefeuille_id));

grant select, insert, update, delete on public.pilotage_fe_followup to authenticated;
