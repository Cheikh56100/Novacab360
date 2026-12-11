-- V0.6.3 : archivage privé des documents signés et notifications internes.
alter table public.missions
  add column if not exists signed_pdf_path text,
  add column if not exists signature_proof_path text,
  add column if not exists signature_archived_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ldm-signed-archives', 'ldm-signed-archives', false, 31457280, array['application/pdf','application/zip'])
on conflict (id) do update set public=false, file_size_limit=31457280, allowed_mime_types=array['application/pdf','application/zip'];

create table if not exists public.ldm_notifications (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  mission_id uuid references public.missions(id) on delete cascade,
  user_id uuid,
  event_type text not null,
  title text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ldm_notifications_inbox_idx on public.ldm_notifications(portefeuille_id, user_id, created_at desc);
alter table public.ldm_notifications enable row level security;
drop policy if exists ldm_notifications_read on public.ldm_notifications;
create policy ldm_notifications_read on public.ldm_notifications for select using (portefeuille_id=public.pilotage_my_portefeuille() and (user_id is null or user_id=auth.uid()));
drop policy if exists ldm_notifications_update on public.ldm_notifications;
create policy ldm_notifications_update on public.ldm_notifications for update using (portefeuille_id=public.pilotage_my_portefeuille() and (user_id is null or user_id=auth.uid())) with check (portefeuille_id=public.pilotage_my_portefeuille() and (user_id is null or user_id=auth.uid()));

create or replace function public.ldm_notify_signed_mission()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='signed' and old.status is distinct from 'signed' then
    insert into public.ldm_notifications(portefeuille_id,mission_id,event_type,title,message)
    values(new.portefeuille_id,new.id,'mission.signed','Lettre de mission signée',
      'La lettre '||coalesce(new.reference,new.id::text)||' a été signée. Vérifiez que les documents signés sont archivés.');
  end if;
  return new;
end $$;
drop trigger if exists ldm_mission_signed_notification on public.missions;
create trigger ldm_mission_signed_notification after update of status on public.missions
for each row execute function public.ldm_notify_signed_mission();

-- Les fichiers restent privés. Seuls les membres du cabinet peuvent les lire.
drop policy if exists ldm_signed_archive_read on storage.objects;
create policy ldm_signed_archive_read on storage.objects for select to authenticated
using (bucket_id='ldm-signed-archives' and (storage.foldername(name))[1]=public.pilotage_my_portefeuille());

create or replace function public.ldm_store_signature_archive(p_mission uuid,p_pdf_path text,p_proof_path text)
returns void language plpgsql security definer set search_path=public as $$
declare m public.missions;
begin
  select * into m from public.missions where id=p_mission for update;
  if not found or m.status <> 'signed' then raise exception 'Mission signée introuvable'; end if;
  perform set_config('pilotage.transition','on',true);
  update public.missions set signed_pdf_path=p_pdf_path, signed_document_path=p_pdf_path,
    signature_proof_path=p_proof_path, signature_archived_at=now() where id=p_mission;
end $$;
revoke all on function public.ldm_store_signature_archive(uuid,text,text) from public, anon, authenticated;
grant execute on function public.ldm_store_signature_archive(uuid,text,text) to service_role;
