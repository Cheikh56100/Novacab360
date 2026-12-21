-- Preserve official registry lookup evidence and the values accepted by the operator.
-- Additive only: existing prospect data and workflows remain untouched.
create table if not exists public.ldm_prospect_registry_lookups (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null references public.portefeuilles(id),
  prospect_id uuid not null references public.ldm_prospects(id) on delete cascade,
  source text not null default 'recherche-entreprises.api.gouv.fr',
  queried_siren text not null check (queried_siren ~ '^[0-9]{9}$'),
  raw_payload jsonb not null default '{}'::jsonb,
  mapped_values jsonb not null default '{}'::jsonb,
  accepted_values jsonb not null default '{}'::jsonb,
  retrieved_at timestamptz not null,
  created_by_user_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists ldm_prospect_registry_lookups_prospect_idx
  on public.ldm_prospect_registry_lookups (prospect_id, created_at desc);
create index if not exists ldm_prospect_registry_lookups_portefeuille_idx
  on public.ldm_prospect_registry_lookups (portefeuille_id);

alter table public.ldm_prospect_registry_lookups enable row level security;

 drop policy if exists ldm_prospect_registry_lookups_select on public.ldm_prospect_registry_lookups;
create policy ldm_prospect_registry_lookups_select
  on public.ldm_prospect_registry_lookups for select to authenticated
  using (is_super_admin() or portefeuille_id = pilotage_my_portefeuille());

 drop policy if exists ldm_prospect_registry_lookups_insert on public.ldm_prospect_registry_lookups;
create policy ldm_prospect_registry_lookups_insert
  on public.ldm_prospect_registry_lookups for insert to authenticated
  with check (
    created_by_user_id = (select auth.uid())
    and (is_super_admin() or portefeuille_id = pilotage_my_portefeuille())
    and exists (
      select 1 from public.ldm_prospects p
      where p.id = prospect_id and p.portefeuille_id = ldm_prospect_registry_lookups.portefeuille_id
    )
  );

revoke all on public.ldm_prospect_registry_lookups from anon;
grant select, insert on public.ldm_prospect_registry_lookups to authenticated;
