-- Suivi Avis: impose l'habilitation logicielle sur toutes les lectures/écritures
-- des métadonnées et documents fiscaux, en plus du périmètre portefeuille/dossier.
drop policy if exists novacab_tax_notice_imports_select_scope on public.novacab_tax_notice_imports;
create policy novacab_tax_notice_imports_select_scope on public.novacab_tax_notice_imports
for select to authenticated
using (private.novacab_has_software_access('suivi-avis') and (is_super_admin() or (portefeuille_id=current_portefeuille_id() and is_current_user_active())));

drop policy if exists novacab_tax_notice_records_select_scope on public.novacab_tax_notice_records;
create policy novacab_tax_notice_records_select_scope on public.novacab_tax_notice_records
for select to authenticated
using (private.novacab_has_software_access('suivi-avis') and (is_super_admin() or (portefeuille_id=current_portefeuille_id() and is_current_user_active() and (current_user_full_dossier_scope() or exists(select 1 from public.clients c where c.id=novacab_tax_notice_records.client_id and c.portefeuille_id=novacab_tax_notice_records.portefeuille_id and pilotage_can_access_client_data(c.portefeuille_id,c.data))))));

drop policy if exists novacab_tax_notice_work_items_select_scope on public.novacab_tax_notice_work_items;
create policy novacab_tax_notice_work_items_select_scope on public.novacab_tax_notice_work_items
for select to authenticated
using (private.novacab_has_software_access('suivi-avis') and (is_super_admin() or (portefeuille_id=current_portefeuille_id() and is_current_user_active() and exists(select 1 from public.clients c where c.id=novacab_tax_notice_work_items.client_id and c.portefeuille_id=novacab_tax_notice_work_items.portefeuille_id and pilotage_can_access_client_data(c.portefeuille_id,c.data)))));

drop policy if exists novacab_tax_notice_work_comments_select_scope on public.novacab_tax_notice_work_comments;
create policy novacab_tax_notice_work_comments_select_scope on public.novacab_tax_notice_work_comments
for select to authenticated
using (private.novacab_has_software_access('suivi-avis') and (is_super_admin() or (portefeuille_id=current_portefeuille_id() and is_current_user_active() and exists(select 1 from public.clients c where c.id=novacab_tax_notice_work_comments.client_id and c.portefeuille_id=novacab_tax_notice_work_comments.portefeuille_id and pilotage_can_access_client_data(c.portefeuille_id,c.data)))));

drop policy if exists novacab_tax_notice_documents_select_scope on public.novacab_tax_notice_documents;
create policy novacab_tax_notice_documents_select_scope on public.novacab_tax_notice_documents
for select to authenticated
using (private.novacab_has_software_access('suivi-avis') and (is_super_admin() or (portefeuille_id=current_portefeuille_id() and is_current_user_active() and pilotage_can_access_client_id(portefeuille_id,client_id))));

drop policy if exists novacab_tax_notice_documents_insert_scope on public.novacab_tax_notice_documents;
create policy novacab_tax_notice_documents_insert_scope on public.novacab_tax_notice_documents
for insert to authenticated
with check (private.novacab_has_software_access('suivi-avis') and portefeuille_id=current_portefeuille_id() and is_current_user_active() and created_by=(select auth.uid()) and tax_type='CFE' and pilotage_can_access_client_id(portefeuille_id,client_id) and exists(select 1 from public.novacab_tax_notice_records r where r.import_id=novacab_tax_notice_documents.import_id and r.portefeuille_id=novacab_tax_notice_documents.portefeuille_id and r.client_id=novacab_tax_notice_documents.client_id and r.siren=novacab_tax_notice_documents.siren));

drop policy if exists novacab_tax_notice_documents_delete_scope on public.novacab_tax_notice_documents;
create policy novacab_tax_notice_documents_delete_scope on public.novacab_tax_notice_documents
for delete to authenticated
using (private.novacab_has_software_access('suivi-avis') and portefeuille_id=current_portefeuille_id() and is_current_user_active() and pilotage_can_access_client_id(portefeuille_id,client_id));
