drop policy if exists novacab_team_software_access_insert on public.novacab_team_software_access;
create policy novacab_team_software_access_insert
on public.novacab_team_software_access
for insert to authenticated
with check (
  exists (
    select 1
    from public.team t
    join public.novacab_cabinet_software_access ca
      on ca.portefeuille_id = t.portefeuille_id
     and ca.software_slug = novacab_team_software_access.software_slug
     and ca.is_enabled = true
    where t.id = novacab_team_software_access.team_id
      and lower(coalesce(t.statut,'actif')) = 'actif'
      and private.novacab_is_cabinet_admin(t.portefeuille_id)
  )
);

drop policy if exists novacab_team_software_access_update on public.novacab_team_software_access;
create policy novacab_team_software_access_update
on public.novacab_team_software_access
for update to authenticated
using (
  exists (
    select 1 from public.team t
    where t.id = novacab_team_software_access.team_id
      and private.novacab_is_cabinet_admin(t.portefeuille_id)
  )
)
with check (
  exists (
    select 1
    from public.team t
    join public.novacab_cabinet_software_access ca
      on ca.portefeuille_id = t.portefeuille_id
     and ca.software_slug = novacab_team_software_access.software_slug
     and ca.is_enabled = true
    where t.id = novacab_team_software_access.team_id
      and lower(coalesce(t.statut,'actif')) = 'actif'
      and private.novacab_is_cabinet_admin(t.portefeuille_id)
  )
);
