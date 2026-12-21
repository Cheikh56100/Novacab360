-- L'accès aux lignes AGO exige aussi l'habilitation au logiciel indépendant.
drop policy if exists pilotage_ago_records_select on public.pilotage_ago_records;
create policy pilotage_ago_records_select on public.pilotage_ago_records
for select to authenticated using (
  private.novacab_has_software_access('suivi-ago')
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
);
drop policy if exists pilotage_ago_records_insert on public.pilotage_ago_records;
create policy pilotage_ago_records_insert on public.pilotage_ago_records
for insert to authenticated with check (
  private.novacab_has_software_access('suivi-ago')
  and created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
);
drop policy if exists pilotage_ago_records_update on public.pilotage_ago_records;
create policy pilotage_ago_records_update on public.pilotage_ago_records
for update to authenticated using (
  private.novacab_has_software_access('suivi-ago')
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
) with check (
  private.novacab_has_software_access('suivi-ago')
  and updated_by=(select auth.uid())
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
);
