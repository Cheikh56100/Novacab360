-- Connaissance client LCB-FT : couche dédiée, vérifications et instantanés immuables.
-- Les fiches CRM et les documents existants restent les sources de saisie/documentation.
create table if not exists public.lcbft_client_knowledge (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null unique references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text not null,
  declared_data jsonb not null default '{}'::jsonb,
  activity_data jsonb not null default '{}'::jsonb,
  relationship_data jsonb not null default '{}'::jsonb,
  beneficial_owners jsonb not null default '[]'::jsonb,
  updated_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  next_review_at date
);
create index if not exists lcbft_client_knowledge_case_idx on public.lcbft_client_knowledge(case_id);

create table if not exists public.lcbft_knowledge_verifications (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  field_path text not null,
  status text not null check(status in ('verified','rejected','pending')),
  source text not null default '',
  document_id uuid references public.pilotage_client_documents(id) on delete set null,
  notes text not null default '',
  verified_at timestamptz not null default now(),
  verified_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists lcbft_knowledge_verifications_case_idx on public.lcbft_knowledge_verifications(case_id, verified_at desc);

create table if not exists public.lcbft_knowledge_snapshots (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text not null,
  version_number integer not null,
  status text not null check(status in ('complete','incomplete','to_update')),
  completeness_pct integer not null check(completeness_pct between 0 and 100),
  snapshot_data jsonb not null,
  verification_summary jsonb not null default '{}'::jsonb,
  source_profile_updated_at timestamptz,
  created_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique(case_id, version_number)
);
create index if not exists lcbft_knowledge_snapshots_case_idx on public.lcbft_knowledge_snapshots(case_id, version_number desc);

alter table public.lcbft_client_knowledge enable row level security;
alter table public.lcbft_knowledge_verifications enable row level security;
alter table public.lcbft_knowledge_snapshots enable row level security;

drop policy if exists lcbft_client_knowledge_read on public.lcbft_client_knowledge;
create policy lcbft_client_knowledge_read on public.lcbft_client_knowledge for select to authenticated
using(portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_client_knowledge.case_id and c.portefeuille_id=lcbft_client_knowledge.portefeuille_id));
drop policy if exists lcbft_client_knowledge_insert on public.lcbft_client_knowledge;
create policy lcbft_client_knowledge_insert on public.lcbft_client_knowledge for insert to authenticated
with check(portefeuille_id=public.pilotage_my_portefeuille() and updated_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_client_knowledge.case_id and c.portefeuille_id=lcbft_client_knowledge.portefeuille_id and c.client_id=lcbft_client_knowledge.client_id));
drop policy if exists lcbft_client_knowledge_update on public.lcbft_client_knowledge;
create policy lcbft_client_knowledge_update on public.lcbft_client_knowledge for update to authenticated
using(portefeuille_id=public.pilotage_my_portefeuille())
with check(portefeuille_id=public.pilotage_my_portefeuille() and updated_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_client_knowledge.case_id and c.portefeuille_id=lcbft_client_knowledge.portefeuille_id and c.client_id=lcbft_client_knowledge.client_id));

drop policy if exists lcbft_knowledge_verifications_read on public.lcbft_knowledge_verifications;
create policy lcbft_knowledge_verifications_read on public.lcbft_knowledge_verifications for select to authenticated
using(portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_knowledge_verifications.case_id and c.portefeuille_id=lcbft_knowledge_verifications.portefeuille_id));
drop policy if exists lcbft_knowledge_verifications_insert on public.lcbft_knowledge_verifications;
create policy lcbft_knowledge_verifications_insert on public.lcbft_knowledge_verifications for insert to authenticated
with check(portefeuille_id=public.pilotage_my_portefeuille() and verified_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_knowledge_verifications.case_id and c.portefeuille_id=lcbft_knowledge_verifications.portefeuille_id) and (document_id is null or exists(select 1 from public.lcbft_cases c join public.pilotage_client_documents d on d.client_id=c.client_id and d.portefeuille_id=c.portefeuille_id where c.id=lcbft_knowledge_verifications.case_id and d.id=lcbft_knowledge_verifications.document_id)));

drop policy if exists lcbft_knowledge_snapshots_read on public.lcbft_knowledge_snapshots;
create policy lcbft_knowledge_snapshots_read on public.lcbft_knowledge_snapshots for select to authenticated
using(portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_knowledge_snapshots.case_id and c.portefeuille_id=lcbft_knowledge_snapshots.portefeuille_id));
drop policy if exists lcbft_knowledge_snapshots_insert on public.lcbft_knowledge_snapshots;
create policy lcbft_knowledge_snapshots_insert on public.lcbft_knowledge_snapshots for insert to authenticated
with check(portefeuille_id=public.pilotage_my_portefeuille() and created_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_knowledge_snapshots.case_id and c.portefeuille_id=lcbft_knowledge_snapshots.portefeuille_id and c.client_id=lcbft_knowledge_snapshots.client_id));
-- Les instantanés sont strictement append-only : aucun droit UPDATE/DELETE n'est accordé.
revoke update, delete on public.lcbft_knowledge_snapshots from authenticated;
grant select,insert,update on public.lcbft_client_knowledge to authenticated;
grant select,insert on public.lcbft_knowledge_verifications to authenticated;
grant select,insert on public.lcbft_knowledge_snapshots to authenticated;

alter table public.lcbft_risk_assessments add column if not exists knowledge_snapshot_id uuid references public.lcbft_knowledge_snapshots(id) on delete restrict;
create index if not exists lcbft_risk_assessments_knowledge_snapshot_idx on public.lcbft_risk_assessments(knowledge_snapshot_id);
