-- Optimisation sans changement de périmètre : les valeurs de session sont
-- évaluées une seule fois par requête plutôt qu'à chaque ligne RLS.

drop policy if exists novacab_cabinet_meetings_delete on public.novacab_cabinet_meetings;
create policy novacab_cabinet_meetings_delete on public.novacab_cabinet_meetings for delete to authenticated using (
  private.novacab_has_software_access('paperasse')
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
  and (created_by = (select auth.uid()) or exists (select 1 from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.role,'')) in ('admin','expert')))
);
drop policy if exists novacab_cabinet_meetings_insert on public.novacab_cabinet_meetings;
create policy novacab_cabinet_meetings_insert on public.novacab_cabinet_meetings for insert to authenticated with check (
  private.novacab_has_software_access('paperasse')
  and created_by = (select auth.uid())
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
);
drop policy if exists novacab_cabinet_meetings_read on public.novacab_cabinet_meetings;
create policy novacab_cabinet_meetings_read on public.novacab_cabinet_meetings for select to authenticated using (
  private.novacab_has_software_access('paperasse')
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
);
drop policy if exists novacab_cabinet_meetings_update on public.novacab_cabinet_meetings;
create policy novacab_cabinet_meetings_update on public.novacab_cabinet_meetings for update to authenticated using (
  private.novacab_has_software_access('paperasse')
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
  and (created_by = (select auth.uid()) or exists (select 1 from public.team t where t.auth_user_id = (select auth.uid()) and (lower(coalesce(t.role,'')) in ('admin','expert','directeur','directeur de mission','chef de mission') or coalesce(t.roles,'{}'::text[]) && array['admin','expert','directeur','directeur_mission','chef_de_mission'])))
) with check (
  private.novacab_has_software_access('paperasse')
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
);
drop policy if exists novacab_cabinet_resources_manage on public.novacab_cabinet_resources;
create policy novacab_cabinet_resources_manage on public.novacab_cabinet_resources for all to authenticated using (
  private.novacab_has_software_access('paperasse')
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
  and exists (select 1 from public.team t where t.auth_user_id = (select auth.uid()) and (lower(coalesce(t.role,'')) in ('admin','expert','directeur','directeur de mission','chef de mission') or coalesce(t.roles,'{}'::text[]) && array['admin','expert','directeur','directeur_mission','chef_de_mission']))
) with check (
  private.novacab_has_software_access('paperasse')
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
  and exists (select 1 from public.team t where t.auth_user_id = (select auth.uid()) and (lower(coalesce(t.role,'')) in ('admin','expert','directeur','directeur de mission','chef de mission') or coalesce(t.roles,'{}'::text[]) && array['admin','expert','directeur','directeur_mission','chef_de_mission']))
);
drop policy if exists novacab_cabinet_resources_read on public.novacab_cabinet_resources;
create policy novacab_cabinet_resources_read on public.novacab_cabinet_resources for select to authenticated using (
  private.novacab_has_software_access('paperasse')
  and portefeuille_id = (select t.portefeuille_id from public.team t where t.auth_user_id = (select auth.uid()) and lower(coalesce(t.statut,'actif')) in ('actif','active') limit 1)
);
drop policy if exists tax_audit_reports_insert_scope on public.tax_audit_reports;
create policy tax_audit_reports_insert_scope on public.tax_audit_reports for insert with check (
  created_by = (select auth.uid())
  and (select public.pilotage_can_access_client_id(portefeuille_id, client_id))
);
