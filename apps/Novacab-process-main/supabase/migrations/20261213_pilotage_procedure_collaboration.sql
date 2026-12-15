-- Phase 4 : collaboration, commentaires, pièces jointes et annuaire limité au portefeuille.
-- Migration additive. Aucune table Novacab partagée n'est modifiée.

create table if not exists public.pilotage_procedure_comments (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  procedure_id uuid not null references public.pilotage_procedures(id) on delete cascade,
  step_id uuid references public.pilotage_procedure_steps(id) on delete set null,
  body text not null check (length(trim(body)) between 1 and 10000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.pilotage_procedure_attachments (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  procedure_id uuid not null references public.pilotage_procedures(id) on delete cascade,
  step_id uuid references public.pilotage_procedure_steps(id) on delete set null,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null check (size_bytes >= 0),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists pilotage_procedure_comments_timeline_idx on public.pilotage_procedure_comments(procedure_id,created_at desc);
create index if not exists pilotage_procedure_attachments_procedure_idx on public.pilotage_procedure_attachments(procedure_id,created_at desc);

alter table public.pilotage_procedure_comments enable row level security;
alter table public.pilotage_procedure_attachments enable row level security;

drop policy if exists pilotage_procedure_comments_select on public.pilotage_procedure_comments;
create policy pilotage_procedure_comments_select on public.pilotage_procedure_comments for select to authenticated
using (exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_comments.portefeuille_id and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));
drop policy if exists pilotage_procedure_comments_insert on public.pilotage_procedure_comments;
create policy pilotage_procedure_comments_insert on public.pilotage_procedure_comments for insert to authenticated
with check (created_by=auth.uid() and exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_comments.portefeuille_id and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

drop policy if exists pilotage_procedure_attachments_select on public.pilotage_procedure_attachments;
create policy pilotage_procedure_attachments_select on public.pilotage_procedure_attachments for select to authenticated
using (exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_attachments.portefeuille_id and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));
drop policy if exists pilotage_procedure_attachments_insert on public.pilotage_procedure_attachments;
create policy pilotage_procedure_attachments_insert on public.pilotage_procedure_attachments for insert to authenticated
with check (uploaded_by=auth.uid() and exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_attachments.portefeuille_id and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));
drop policy if exists pilotage_procedure_attachments_delete on public.pilotage_procedure_attachments;
create policy pilotage_procedure_attachments_delete on public.pilotage_procedure_attachments for delete to authenticated
using (uploaded_by=auth.uid() and exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_attachments.portefeuille_id and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

grant select,insert on public.pilotage_procedure_comments to authenticated;
grant select,insert,delete on public.pilotage_procedure_attachments to authenticated;

-- Fonction étroite : l'utilisateur ne peut obtenir que les collaborateurs actifs de son portefeuille.
create or replace function public.pilotage_list_portfolio_collaborators()
returns table(user_id uuid, display_name text, email text, role_name text)
language sql
security definer
set search_path = public
stable
as $$
  select tm.auth_user_id,
         coalesce(nullif(trim(tm.nom),''), nullif(trim(tm.email),''), 'Collaborateur') as display_name,
         coalesce(tm.email,'') as email,
         coalesce(tm.role,'') as role_name
  from public.team tm
  where tm.auth_user_id is not null
    and coalesce(tm.statut,'actif')='actif'
    and tm.portefeuille_id = (
      select own.portefeuille_id from public.team own
      where own.auth_user_id=auth.uid() and coalesce(own.statut,'actif')='actif'
      order by own.id limit 1
    )
  order by display_name;
$$;
revoke all on function public.pilotage_list_portfolio_collaborators() from public;
grant execute on function public.pilotage_list_portfolio_collaborators() to authenticated;

-- Stockage privé : chemin portefeuille_id/procedure_uuid/nom-fichier.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('pilotage-procedure-files','pilotage-procedure-files',false,15728640,
  array['application/pdf','image/png','image/jpeg','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','text/plain'])
on conflict (id) do update set public=false,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists pilotage_procedure_storage_select on storage.objects;
create policy pilotage_procedure_storage_select on storage.objects for select to authenticated
using (bucket_id='pilotage-procedure-files' and exists (
  select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid()
  where p.id::text=split_part(name,'/',2) and p.portefeuille_id=split_part(name,'/',1)
    and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)
));
drop policy if exists pilotage_procedure_storage_insert on storage.objects;
create policy pilotage_procedure_storage_insert on storage.objects for insert to authenticated
with check (bucket_id='pilotage-procedure-files' and exists (
  select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid()
  where p.id::text=split_part(name,'/',2) and p.portefeuille_id=split_part(name,'/',1)
    and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)
));
drop policy if exists pilotage_procedure_storage_delete on storage.objects;
create policy pilotage_procedure_storage_delete on storage.objects for delete to authenticated
using (bucket_id='pilotage-procedure-files' and exists (
  select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid()
  where p.id::text=split_part(name,'/',2) and p.portefeuille_id=split_part(name,'/',1)
    and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)
));
