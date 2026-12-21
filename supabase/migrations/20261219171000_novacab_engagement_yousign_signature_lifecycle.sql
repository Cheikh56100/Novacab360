-- Additive Yousign lifecycle metadata. Existing engagement letters and history remain intact.
alter table public.pilotage_engagement_letters
  add column if not exists signature_provider text not null default 'manual',
  add column if not exists signature_status text not null default 'not_started',
  add column if not exists signature_request_id text,
  add column if not exists signature_document_id text,
  add column if not exists signature_signer_id text,
  add column if not exists signature_document_storage_path text,
  add column if not exists signature_started_at timestamptz,
  add column if not exists signature_completed_at timestamptz,
  add column if not exists signature_last_event_at timestamptz,
  add column if not exists signature_error text;

alter table public.pilotage_engagement_letters
  add constraint pilotage_engagement_letters_signature_provider_check
  check (signature_provider in ('manual','yousign'));
alter table public.pilotage_engagement_letters
  add constraint pilotage_engagement_letters_signature_status_check
  check (signature_status in ('not_started','draft','pending','ongoing','completed','declined','expired','error'));

create unique index if not exists pilotage_engagement_letters_signature_request_uidx
  on public.pilotage_engagement_letters(signature_request_id)
  where signature_request_id is not null;

create table if not exists public.pilotage_engagement_signature_events (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null references public.portefeuilles(id),
  engagement_letter_id uuid not null references public.pilotage_engagement_letters(id) on delete cascade,
  provider text not null default 'yousign' check (provider in ('yousign')),
  provider_event_id text,
  event_type text not null,
  event_status text,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text,
  unique(provider, provider_event_id)
);
create index if not exists pilotage_engagement_signature_events_letter_idx
  on public.pilotage_engagement_signature_events(engagement_letter_id, received_at desc);
create index if not exists pilotage_engagement_signature_events_portefeuille_idx
  on public.pilotage_engagement_signature_events(portefeuille_id);

alter table public.pilotage_engagement_signature_events enable row level security;
create policy pilotage_engagement_signature_events_read
  on public.pilotage_engagement_signature_events for select to authenticated
  using (is_super_admin() or exists (
    select 1 from public.team t where t.auth_user_id = (select auth.uid())
      and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_engagement_signature_events.portefeuille_id
  ));
revoke all on public.pilotage_engagement_signature_events from anon, authenticated;
grant select on public.pilotage_engagement_signature_events to authenticated;
