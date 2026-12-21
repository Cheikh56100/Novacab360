-- NOVACAB 360 0.8.189 — Gestion documentaire : rôles « responsables » alignés entre l'interface et la base.
-- APPLIQUÉE sur le projet « Pilotage Cabinet comptable » (version adaptée aux politiques réelles : insert / update / delete séparées).
-- Avant : role ∈ ('admin','expert','directeur','directeur de mission','chef de mission') ou roles[] ∩ ('admin','expert','directeur','directeur_mission','chef_de_mission').
-- Désormais la comparaison est normalisée (minuscules, espaces et tirets → underscore) et vérifie l'appartenance au portefeuille.

create or replace function private.novacab_is_cabinet_resource_manager(p_portefeuille text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.team t
    where t.auth_user_id = (select auth.uid())
      and t.portefeuille_id = p_portefeuille
      and lower(coalesce(t.statut,'actif')) in ('actif','active')
      and (
        translate(lower(coalesce(t.role,'')),' -','__') = any (array['admin','super_admin','expert','directeur','directeur_mission','directeur_de_mission','chef_mission','chef_de_mission'])
        or exists (
          select 1 from unnest(coalesce(t.roles,'{}'::text[])) as r(role_name)
          where translate(lower(coalesce(r.role_name,'')),' -','__') = any (array['admin','super_admin','expert','directeur','directeur_mission','directeur_de_mission','chef_mission','chef_de_mission'])
        )
      )
  );
$$;
revoke all on function private.novacab_is_cabinet_resource_manager(text) from public;
grant execute on function private.novacab_is_cabinet_resource_manager(text) to authenticated;

drop policy if exists novacab_cabinet_resources_manage_insert on public.novacab_cabinet_resources;
create policy novacab_cabinet_resources_manage_insert on public.novacab_cabinet_resources for insert to authenticated with check (
  private.novacab_has_software_access('paperasse') and private.novacab_is_cabinet_resource_manager(portefeuille_id)
);
drop policy if exists novacab_cabinet_resources_manage_update on public.novacab_cabinet_resources;
create policy novacab_cabinet_resources_manage_update on public.novacab_cabinet_resources for update to authenticated using (
  private.novacab_has_software_access('paperasse') and private.novacab_is_cabinet_resource_manager(portefeuille_id)
) with check (
  private.novacab_has_software_access('paperasse') and private.novacab_is_cabinet_resource_manager(portefeuille_id)
);
drop policy if exists novacab_cabinet_resources_manage_delete on public.novacab_cabinet_resources;
create policy novacab_cabinet_resources_manage_delete on public.novacab_cabinet_resources for delete to authenticated using (
  private.novacab_has_software_access('paperasse') and private.novacab_is_cabinet_resource_manager(portefeuille_id)
);

drop policy if exists novacab_cabinet_resources_storage_insert on storage.objects;
create policy novacab_cabinet_resources_storage_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'novacab-cabinet-resources'
  and private.novacab_has_software_access('paperasse')
  and private.novacab_is_cabinet_resource_manager((storage.foldername(name))[1])
);
drop policy if exists novacab_cabinet_resources_storage_update on storage.objects;
create policy novacab_cabinet_resources_storage_update on storage.objects for update to authenticated using (
  bucket_id = 'novacab-cabinet-resources'
  and private.novacab_has_software_access('paperasse')
  and private.novacab_is_cabinet_resource_manager((storage.foldername(name))[1])
) with check (
  bucket_id = 'novacab-cabinet-resources'
  and private.novacab_has_software_access('paperasse')
  and private.novacab_is_cabinet_resource_manager((storage.foldername(name))[1])
);
