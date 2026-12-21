create or replace function private.novacab_has_software_access(p_software_slug text)
returns boolean
language sql stable security definer
set search_path = pg_catalog, public, auth, private
as $$
  select private.novacab_is_super_admin()
    or exists (
      select 1
      from public.team t
      join public.novacab_cabinet_software_access ca
        on ca.portefeuille_id = t.portefeuille_id
       and ca.software_slug = p_software_slug
       and ca.is_enabled = true
      join public.novacab_platform_software s
        on s.slug = ca.software_slug
       and s.is_active = true
       and s.lifecycle_status = 'available'
      left join public.novacab_team_software_access ta
        on ta.team_id = t.id
       and ta.software_slug = p_software_slug
      where t.auth_user_id = (select auth.uid())
        and lower(coalesce(t.statut,'actif')) = 'actif'
        and coalesce(ta.is_enabled, true) = true
    );
$$;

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
    join public.novacab_platform_software s
      on s.slug = ca.software_slug
     and s.is_active = true
     and s.lifecycle_status = 'available'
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
    join public.novacab_platform_software s
      on s.slug = ca.software_slug
     and s.is_active = true
     and s.lifecycle_status = 'available'
    where t.id = novacab_team_software_access.team_id
      and lower(coalesce(t.statut,'actif')) = 'actif'
      and private.novacab_is_cabinet_admin(t.portefeuille_id)
  )
);
