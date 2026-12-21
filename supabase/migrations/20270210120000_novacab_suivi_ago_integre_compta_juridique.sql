-- APPLIQUÉE sur le projet « Pilotage Cabinet comptable » le 21/12/2026.
-- NOVACAB 360 0.8.184 — Suivi AGO est intégré à NOVACAB Compta (espace Juridique).
-- Le logiciel indépendant « suivi-ago » est retiré du catalogue.
-- Les données de public.pilotage_ago_records sont conservées telles quelles.

-- 1) L'accès aux lignes AGO dépend désormais de l'habilitation NOVACAB Compta
--    (l'habilitation « suivi-ago » n'existe plus).
drop policy if exists pilotage_ago_records_select on public.pilotage_ago_records;
create policy pilotage_ago_records_select on public.pilotage_ago_records
for select to authenticated using (
  private.novacab_has_software_access('novacab-compta')
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
);

drop policy if exists pilotage_ago_records_insert on public.pilotage_ago_records;
create policy pilotage_ago_records_insert on public.pilotage_ago_records
for insert to authenticated with check (
  private.novacab_has_software_access('novacab-compta')
  and created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
);

drop policy if exists pilotage_ago_records_update on public.pilotage_ago_records;
create policy pilotage_ago_records_update on public.pilotage_ago_records
for update to authenticated using (
  private.novacab_has_software_access('novacab-compta')
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
) with check (
  private.novacab_has_software_access('novacab-compta')
  and updated_by=(select auth.uid())
  and public.pilotage_can_access_client_id(portefeuille_id,client_id)
);

-- 2) Retrait du logiciel indépendant du catalogue. La ligne est conservée (statut
--    « retired ») car les clés étrangères des habilitations pointent vers elle ;
--    les habilitations cabinet et individuelles sont désactivées, pas supprimées.
update public.novacab_cabinet_software_access
   set is_enabled=false, updated_at=now()
 where software_slug='suivi-ago' and is_enabled is true;

update public.novacab_team_software_access
   set is_enabled=false, updated_at=now()
 where software_slug='suivi-ago' and is_enabled is true;

update public.novacab_platform_software
   set lifecycle_status='retired', is_active=false, updated_at=now()
 where slug='suivi-ago';
