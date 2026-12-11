-- Novacab Process — saisie sécurisée du temps passé par dossier.
-- Les heures validées alimenteront le coût de production ; aucune durée n'est
-- convertie en coût tant que le temps productif annuel du collaborateur n'est pas renseigné.
begin;

alter table public.process_collaborator_costs
  add column if not exists annual_productive_hours numeric(8,2)
  check (annual_productive_hours is null or annual_productive_hours > 0);

create table if not exists public.process_client_time_entries (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  team_member_id text not null,
  work_date date not null,
  activity text not null check (length(btrim(activity)) > 0),
  description text not null default '',
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  billable boolean not null default false,
  status text not null default 'draft' check (status in ('draft','submitted','validated','rejected')),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  validated_by uuid references auth.users(id) on delete restrict,
  validated_at timestamptz,
  rejection_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint process_client_time_validation_consistency check (
    (status = 'validated' and validated_by is not null and validated_at is not null)
    or (status <> 'validated' and validated_by is null and validated_at is null)
  )
);

create index if not exists process_client_time_client_date_idx
  on public.process_client_time_entries(portefeuille_id, client_id, work_date desc);
create index if not exists process_client_time_member_date_idx
  on public.process_client_time_entries(portefeuille_id, team_member_id, work_date desc);

alter table public.process_client_time_entries enable row level security;

-- Lecture : chaque collaborateur voit ses propres temps ; la direction voit
-- les temps du portefeuille. Le contrôle d'accès au dossier reste obligatoire.
drop policy if exists process_client_time_select on public.process_client_time_entries;
create policy process_client_time_select on public.process_client_time_entries
for select to authenticated
using (
  public.pilotage_can_access_client_id(process_client_time_entries.portefeuille_id, process_client_time_entries.client_id)
  and (
    created_by = auth.uid()
    or public.process_can_manage_collaborator_costs(process_client_time_entries.portefeuille_id)
  )
);

-- Création : uniquement pour le membre actif correspondant à la session.
drop policy if exists process_client_time_insert on public.process_client_time_entries;
create policy process_client_time_insert on public.process_client_time_entries
for insert to authenticated
with check (
  created_by = auth.uid()
  and status in ('draft','submitted')
  and validated_by is null and validated_at is null
  and public.pilotage_can_access_client_id(process_client_time_entries.portefeuille_id, process_client_time_entries.client_id)
  and exists (
    select 1 from public.team t
    where t.id::text = process_client_time_entries.team_member_id
      and t.auth_user_id = auth.uid()
      and t.portefeuille_id::text = process_client_time_entries.portefeuille_id
      and lower(coalesce(nullif(trim(t.statut),''),'actif')) = 'actif'
  )
);

-- Le collaborateur peut corriger uniquement ses brouillons/rejets ;
-- la direction peut valider ou corriger dans le périmètre autorisé.
drop policy if exists process_client_time_update on public.process_client_time_entries;
create policy process_client_time_update on public.process_client_time_entries
for update to authenticated
using (
  public.pilotage_can_access_client_id(process_client_time_entries.portefeuille_id, process_client_time_entries.client_id)
  and (
    (created_by = auth.uid() and status in ('draft','rejected'))
    or public.process_can_manage_collaborator_costs(process_client_time_entries.portefeuille_id)
  )
)
with check (
  public.pilotage_can_access_client_id(process_client_time_entries.portefeuille_id, process_client_time_entries.client_id)
  and (
    (created_by = auth.uid() and status in ('draft','rejected') and validated_by is null and validated_at is null
      and exists (select 1 from public.team t where t.id::text = process_client_time_entries.team_member_id and t.auth_user_id = auth.uid() and t.portefeuille_id::text = process_client_time_entries.portefeuille_id and lower(coalesce(nullif(trim(t.statut),''),'actif')) = 'actif'))
    or public.process_can_manage_collaborator_costs(process_client_time_entries.portefeuille_id)
  )
);

drop policy if exists process_client_time_delete on public.process_client_time_entries;
create policy process_client_time_delete on public.process_client_time_entries
for delete to authenticated
using (
  public.pilotage_can_access_client_id(process_client_time_entries.portefeuille_id, process_client_time_entries.client_id)
  and created_by = auth.uid() and status in ('draft','rejected')
);

revoke all on public.process_client_time_entries from anon;
grant select, insert, update, delete on public.process_client_time_entries to authenticated;
notify pgrst, 'reload schema';
commit;
