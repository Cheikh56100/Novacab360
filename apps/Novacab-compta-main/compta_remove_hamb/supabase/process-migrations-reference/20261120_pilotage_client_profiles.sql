-- Dossier client enrichi. Les clients de public.clients restent la source de référence
-- et demeurent en lecture seule : cette extension ne duplique ni ne modifie cette table.
create table if not exists public.pilotage_client_profiles (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  legal jsonb not null default '{}'::jsonb,
  activity jsonb not null default '{}'::jsonb,
  leaders jsonb not null default '[]'::jsonb,
  shareholders jsonb not null default '[]'::jsonb,
  beneficial_owners jsonb not null default '[]'::jsonb,
  financials jsonb not null default '[]'::jsonb,
  contacts jsonb not null default '[]'::jsonb,
  relationship jsonb not null default '{}'::jsonb,
  source_meta jsonb not null default '{}'::jsonb,
  created_by uuid not null default auth.uid(),
  updated_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(portefeuille_id, client_id)
);
create index if not exists pilotage_client_profiles_client_idx on public.pilotage_client_profiles(client_id);
create index if not exists pilotage_client_profiles_portefeuille_idx on public.pilotage_client_profiles(portefeuille_id);
alter table public.pilotage_client_profiles enable row level security;
drop policy if exists pilotage_client_profiles_read on public.pilotage_client_profiles;
drop policy if exists pilotage_client_profiles_insert on public.pilotage_client_profiles;
drop policy if exists pilotage_client_profiles_update on public.pilotage_client_profiles;
create policy pilotage_client_profiles_read on public.pilotage_client_profiles
for select to authenticated using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_profiles.portefeuille_id)
  and exists(select 1 from public.clients c where c.id::text=pilotage_client_profiles.client_id and c.portefeuille_id::text=pilotage_client_profiles.portefeuille_id));
create policy pilotage_client_profiles_insert on public.pilotage_client_profiles
for insert to authenticated with check (created_by=auth.uid() and updated_by=auth.uid()
  and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_profiles.portefeuille_id)
  and exists(select 1 from public.clients c where c.id::text=pilotage_client_profiles.client_id and c.portefeuille_id::text=pilotage_client_profiles.portefeuille_id));
create policy pilotage_client_profiles_update on public.pilotage_client_profiles
for update to authenticated using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_profiles.portefeuille_id))
with check (updated_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_profiles.portefeuille_id)
  and exists(select 1 from public.clients c where c.id::text=pilotage_client_profiles.client_id and c.portefeuille_id::text=pilotage_client_profiles.portefeuille_id));
grant select,insert,update on public.pilotage_client_profiles to authenticated;

create table if not exists public.pilotage_client_documents (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  name text not null,
  document_type text not null default 'Autre',
  storage_path text not null,
  mime_type text,
  size_bytes bigint,
  added_at timestamptz not null default now(),
  expires_at date,
  comment text not null default '',
  created_by uuid not null default auth.uid()
);
create index if not exists pilotage_client_documents_lookup_idx on public.pilotage_client_documents(portefeuille_id,client_id,added_at desc);
alter table public.pilotage_client_documents enable row level security;
drop policy if exists pilotage_client_documents_read on public.pilotage_client_documents;
drop policy if exists pilotage_client_documents_insert on public.pilotage_client_documents;
drop policy if exists pilotage_client_documents_delete on public.pilotage_client_documents;
drop policy if exists pilotage_client_documents_update on public.pilotage_client_documents;
create policy pilotage_client_documents_read on public.pilotage_client_documents for select to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and t.portefeuille_id=pilotage_client_documents.portefeuille_id)
 and exists(select 1 from public.clients c where c.id::text=pilotage_client_documents.client_id and c.portefeuille_id::text=pilotage_client_documents.portefeuille_id));
create policy pilotage_client_documents_insert on public.pilotage_client_documents for insert to authenticated
with check (created_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_documents.portefeuille_id)
 and exists(select 1 from public.clients c where c.id::text=pilotage_client_documents.client_id and c.portefeuille_id::text=pilotage_client_documents.portefeuille_id));
create policy pilotage_client_documents_update on public.pilotage_client_documents for update to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_documents.portefeuille_id))
with check (exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_documents.portefeuille_id)
 and exists(select 1 from public.clients c where c.id::text=pilotage_client_documents.client_id and c.portefeuille_id::text=pilotage_client_documents.portefeuille_id));
create policy pilotage_client_documents_delete on public.pilotage_client_documents for delete to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and t.portefeuille_id=pilotage_client_documents.portefeuille_id)
 and exists(select 1 from public.clients c where c.id::text=pilotage_client_documents.client_id and c.portefeuille_id::text=pilotage_client_documents.portefeuille_id));
grant select,insert,update,delete on public.pilotage_client_documents to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pilotage-client-documents','pilotage-client-documents',false,15728640,
  array['application/pdf','image/png','image/jpeg','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel'])
on conflict(id) do update set public=false,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists pilotage_client_docs_storage_read on storage.objects;
drop policy if exists pilotage_client_docs_storage_insert on storage.objects;
drop policy if exists pilotage_client_docs_storage_delete on storage.objects;
create policy pilotage_client_docs_storage_read on storage.objects for select to authenticated
using(bucket_id='pilotage-client-documents' and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
 and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=(storage.foldername(name))[1])
 and exists(select 1 from public.clients c where c.id::text=(storage.foldername(name))[2] and c.portefeuille_id::text=(storage.foldername(name))[1]));
create policy pilotage_client_docs_storage_insert on storage.objects for insert to authenticated
with check(bucket_id='pilotage-client-documents' and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
 and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=(storage.foldername(name))[1])
 and exists(select 1 from public.clients c where c.id::text=(storage.foldername(name))[2] and c.portefeuille_id::text=(storage.foldername(name))[1]));
create policy pilotage_client_docs_storage_delete on storage.objects for delete to authenticated
using(bucket_id='pilotage-client-documents' and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
 and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=(storage.foldername(name))[1])
 and exists(select 1 from public.clients c where c.id::text=(storage.foldername(name))[2] and c.portefeuille_id::text=(storage.foldername(name))[1]));
