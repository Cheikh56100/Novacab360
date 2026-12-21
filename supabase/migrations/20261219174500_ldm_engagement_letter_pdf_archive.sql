-- Archivage privé et immuable des versions de lettres de mission.
alter table public.ldm_engagement_letter_versions
  add column if not exists pdf_storage_path text,
  add column if not exists pdf_sha256 text,
  add column if not exists pdf_archived_at timestamptz;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('ldm-engagement-archives','ldm-engagement-archives',false,15728640,array['application/pdf'])
on conflict (id) do nothing;

do $$ begin
  create policy ldm_engagement_archive_read on storage.objects for select to authenticated
    using (bucket_id='ldm-engagement-archives' and (public.is_super_admin() or (storage.foldername(name))[1]=public.pilotage_my_portefeuille()));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy ldm_engagement_archive_insert on storage.objects for insert to authenticated
    with check (bucket_id='ldm-engagement-archives' and (public.is_super_admin() or (storage.foldername(name))[1]=public.pilotage_my_portefeuille()));
exception when duplicate_object then null; end $$;

create index if not exists ldm_engagement_letter_versions_archive_idx
  on public.ldm_engagement_letter_versions (portefeuille_id,prospect_id,version_number);
