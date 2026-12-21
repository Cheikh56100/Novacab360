-- Import d'archives MAD MyUnisoft dans NOVACAB Facturation.
-- Les écritures sources sont conservées en zone d'import, sans écraser les factures natives.
create table if not exists public.pilotage_myunisoft_import_batches (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  source_name text not null default '',
  source_version text not null default '',
  source_producer text not null default 'MyUnisoft',
  source_created_at bigint,
  total_entries integer not null default 0,
  imported_count integer not null default 0,
  duplicate_count integer not null default 0,
  error_count integer not null default 0,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.pilotage_myunisoft_documents (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  batch_id uuid not null references public.pilotage_myunisoft_import_batches(id) on delete cascade,
  source_entry_id text not null,
  source_invoice_number text not null default '',
  document_type text not null default 'other' check (document_type in ('purchase','sale','credit_note','other')),
  direction text not null default 'other' check (direction in ('purchase','sale','other')),
  journal_name text not null default '',
  journal_type text not null default '',
  issue_date date,
  due_date date,
  currency text not null default 'EUR',
  party_name text not null default '',
  party_account text not null default '',
  client_id text,
  totals jsonb not null default '{}'::jsonb,
  movements jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  attachment_paths jsonb not null default '[]'::jsonb,
  raw_entry jsonb not null default '{}'::jsonb,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (portefeuille_id, source_entry_id)
);

create index if not exists pilotage_myunisoft_documents_portfolio_date_idx
  on public.pilotage_myunisoft_documents(portefeuille_id, issue_date desc);
create index if not exists pilotage_myunisoft_documents_batch_idx
  on public.pilotage_myunisoft_documents(batch_id);

alter table public.pilotage_myunisoft_import_batches enable row level security;
alter table public.pilotage_myunisoft_documents enable row level security;

drop policy if exists pilotage_myunisoft_batches_read on public.pilotage_myunisoft_import_batches;
create policy pilotage_myunisoft_batches_read on public.pilotage_myunisoft_import_batches
for select to authenticated using (exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_import_batches.portefeuille_id
));
drop policy if exists pilotage_myunisoft_batches_insert on public.pilotage_myunisoft_import_batches;
create policy pilotage_myunisoft_batches_insert on public.pilotage_myunisoft_import_batches
for insert to authenticated with check (created_by=auth.uid() and exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_import_batches.portefeuille_id
));

drop policy if exists pilotage_myunisoft_batches_update on public.pilotage_myunisoft_import_batches;
create policy pilotage_myunisoft_batches_update on public.pilotage_myunisoft_import_batches
for update to authenticated using (created_by=auth.uid() and exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_import_batches.portefeuille_id
)) with check (created_by=auth.uid() and exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_import_batches.portefeuille_id
));

drop policy if exists pilotage_myunisoft_documents_read on public.pilotage_myunisoft_documents;
create policy pilotage_myunisoft_documents_read on public.pilotage_myunisoft_documents
for select to authenticated using (exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_documents.portefeuille_id
));
drop policy if exists pilotage_myunisoft_documents_insert on public.pilotage_myunisoft_documents;
create policy pilotage_myunisoft_documents_insert on public.pilotage_myunisoft_documents
for insert to authenticated with check (created_by=auth.uid() and exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_documents.portefeuille_id
));
drop policy if exists pilotage_myunisoft_documents_update on public.pilotage_myunisoft_documents;
create policy pilotage_myunisoft_documents_update on public.pilotage_myunisoft_documents
for update to authenticated using (exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_documents.portefeuille_id
)) with check (exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_myunisoft_documents.portefeuille_id
));

grant select, insert, update on public.pilotage_myunisoft_import_batches to authenticated;
grant select, insert, update on public.pilotage_myunisoft_documents to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('pilotage-myunisoft-attachments','pilotage-myunisoft-attachments',false,26214400,
  array['application/pdf','image/png','image/jpeg','image/webp','image/tiff','application/xml','application/octet-stream'])
on conflict (id) do update set public=false, file_size_limit=26214400, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists pilotage_myunisoft_attachment_read on storage.objects;
create policy pilotage_myunisoft_attachment_read on storage.objects for select to authenticated
using (bucket_id='pilotage-myunisoft-attachments' and exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=(storage.foldername(name))[1]
));
drop policy if exists pilotage_myunisoft_attachment_insert on storage.objects;
create policy pilotage_myunisoft_attachment_insert on storage.objects for insert to authenticated
with check (bucket_id='pilotage-myunisoft-attachments' and exists (
  select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=(storage.foldername(name))[1]
));
