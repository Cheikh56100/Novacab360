-- NOVACAB Entrée en mission — catalogue, accès documentaires et droits d'écriture.
-- Les migrations LCB-FT prospect et bucket privé précédentes sont déjà enregistrées
-- dans l'historique Supabase du projet ybewryneaksqhtlagvxk.

insert into public.novacab_platform_families(slug,label,description,icon,sort_order,is_active)
values (
  'gestion-missions',
  'Entrée en mission',
  'Prospection, conformité LCB-FT, lettres de mission et ouverture des dossiers.',
  'briefcase-business', 15, true
)
on conflict (slug) do update set
  label=excluded.label,
  description=excluded.description,
  icon=excluded.icon,
  sort_order=excluded.sort_order,
  is_active=true,
  updated_at=now();

insert into public.novacab_platform_software(
  slug,family_slug,label,description,icon,launch_path,lifecycle_status,sort_order,is_active
)
values (
  'novacab-entree-mission','gestion-missions','NOVACAB Entrée en mission',
  'Prospects, lettres de mission, LCB-FT, pièces justificatives et ouverture des dossiers.',
  'briefcase-business','/entree-mission/','available',10,true
)
on conflict (slug) do update set
  family_slug=excluded.family_slug,
  label=excluded.label,
  description=excluded.description,
  icon=excluded.icon,
  launch_path=excluded.launch_path,
  lifecycle_status=excluded.lifecycle_status,
  sort_order=excluded.sort_order,
  is_active=true,
  updated_at=now();

-- Les règles RLS déjà en place restent l'autorité finale pour les prospects.
grant select, insert, update on table public.ldm_prospects to authenticated;

-- Cycle de dépôt des pièces : pending -> uploaded uniquement après stockage effectif.
alter table public.ldm_prospect_documents
  add column if not exists upload_status text not null default 'pending';

alter table public.ldm_prospect_documents
  drop constraint if exists ldm_prospect_documents_upload_status_chk;
alter table public.ldm_prospect_documents
  add constraint ldm_prospect_documents_upload_status_chk
  check (upload_status in ('pending','uploaded'));

grant select, insert, update on table public.ldm_prospect_documents to authenticated;

drop policy if exists ldm_prospect_documents_select on public.ldm_prospect_documents;
create policy ldm_prospect_documents_select
on public.ldm_prospect_documents
for select to authenticated
using (
  public.ldm_can_access_prospect_document(portefeuille_id,prospect_id)
  and (
    upload_status='uploaded'
    or (upload_status='pending' and uploaded_by_user_id=(select auth.uid()))
  )
);

drop policy if exists ldm_prospect_documents_confirm_upload on public.ldm_prospect_documents;
create policy ldm_prospect_documents_confirm_upload
on public.ldm_prospect_documents
for update to authenticated
using (
  upload_status='pending'
  and uploaded_by_user_id=(select auth.uid())
  and public.ldm_can_access_prospect_document(portefeuille_id,prospect_id)
)
with check (
  upload_status='uploaded'
  and uploaded_by_user_id=(select auth.uid())
  and public.ldm_can_access_prospect_document(portefeuille_id,prospect_id)
  and exists (
    select 1 from storage.objects o
    where o.bucket_id='ldm-prospect-documents'
      and o.name=ldm_prospect_documents.storage_path
  )
);

-- Le parent du dossier et le sujet de chaque enregistrement doivent correspondre.
drop policy if exists lcbft_client_knowledge_read on public.lcbft_client_knowledge;
create policy lcbft_client_knowledge_read on public.lcbft_client_knowledge
for select to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and exists (
    select 1 from public.lcbft_cases c
    where c.id=lcbft_client_knowledge.case_id
      and c.portefeuille_id=lcbft_client_knowledge.portefeuille_id
      and c.client_id is not distinct from lcbft_client_knowledge.client_id
      and c.prospect_id is not distinct from lcbft_client_knowledge.prospect_id
  )
);

drop policy if exists lcbft_vigilance_assessments_read on public.lcbft_vigilance_assessments;
create policy lcbft_vigilance_assessments_read on public.lcbft_vigilance_assessments
for select to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and exists (
    select 1 from public.lcbft_cases c
    where c.id=lcbft_vigilance_assessments.case_id
      and c.portefeuille_id=lcbft_vigilance_assessments.portefeuille_id
      and c.client_id is not distinct from lcbft_vigilance_assessments.client_id
      and c.prospect_id is not distinct from lcbft_vigilance_assessments.prospect_id
  )
);

drop policy if exists lcbft_diligences_read on public.lcbft_diligences;
create policy lcbft_diligences_read on public.lcbft_diligences
for select to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and exists (
    select 1 from public.lcbft_cases c
    where c.id=lcbft_diligences.case_id
      and c.portefeuille_id=lcbft_diligences.portefeuille_id
      and c.client_id is not distinct from lcbft_diligences.client_id
      and c.prospect_id is not distinct from lcbft_diligences.prospect_id
  )
);

drop policy if exists lcbft_knowledge_snapshots_read on public.lcbft_knowledge_snapshots;
create policy lcbft_knowledge_snapshots_read on public.lcbft_knowledge_snapshots
for select to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and exists (
    select 1 from public.lcbft_cases c
    where c.id=lcbft_knowledge_snapshots.case_id
      and c.portefeuille_id=lcbft_knowledge_snapshots.portefeuille_id
      and c.client_id is not distinct from lcbft_knowledge_snapshots.client_id
      and c.prospect_id is not distinct from lcbft_knowledge_snapshots.prospect_id
  )
);
