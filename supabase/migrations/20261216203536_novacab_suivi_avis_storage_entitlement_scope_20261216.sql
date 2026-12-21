-- Le bucket PDF CFE reste privé et impose aussi l'habilitation Suivi Avis.
drop policy if exists novacab_tax_notice_pdf_select_scope on storage.objects;
create policy novacab_tax_notice_pdf_select_scope on storage.objects
for select to authenticated
using (bucket_id='novacab-tax-notice-pdfs' and private.novacab_has_software_access('suivi-avis') and exists(select 1 from public.novacab_tax_notice_documents d where d.object_path=objects.name and d.portefeuille_id=public.current_portefeuille_id() and public.pilotage_can_access_client_id(d.portefeuille_id,d.client_id)));

drop policy if exists novacab_tax_notice_pdf_insert_scope on storage.objects;
create policy novacab_tax_notice_pdf_insert_scope on storage.objects
for insert to authenticated
with check (bucket_id='novacab-tax-notice-pdfs' and private.novacab_has_software_access('suivi-avis') and exists(select 1 from public.novacab_tax_notice_documents d where d.object_path=objects.name and d.portefeuille_id=public.current_portefeuille_id() and d.created_by=(select auth.uid()) and public.pilotage_can_access_client_id(d.portefeuille_id,d.client_id)));

drop policy if exists novacab_tax_notice_pdf_delete_scope on storage.objects;
create policy novacab_tax_notice_pdf_delete_scope on storage.objects
for delete to authenticated
using (bucket_id='novacab-tax-notice-pdfs' and private.novacab_has_software_access('suivi-avis') and exists(select 1 from public.novacab_tax_notice_documents d where d.object_path=objects.name and d.portefeuille_id=public.current_portefeuille_id() and public.pilotage_can_access_client_id(d.portefeuille_id,d.client_id)));

drop policy if exists novacab_tax_notice_pdf_update_scope on storage.objects;
create policy novacab_tax_notice_pdf_update_scope on storage.objects
for update to authenticated
using (bucket_id='novacab-tax-notice-pdfs' and private.novacab_has_software_access('suivi-avis') and exists(select 1 from public.novacab_tax_notice_documents d where d.object_path=objects.name and d.portefeuille_id=public.current_portefeuille_id() and public.pilotage_can_access_client_id(d.portefeuille_id,d.client_id)))
with check (bucket_id='novacab-tax-notice-pdfs' and private.novacab_has_software_access('suivi-avis') and exists(select 1 from public.novacab_tax_notice_documents d where d.object_path=objects.name and d.portefeuille_id=public.current_portefeuille_id() and public.pilotage_can_access_client_id(d.portefeuille_id,d.client_id)));
