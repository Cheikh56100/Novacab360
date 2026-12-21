-- Le Super Admin conserve tous les droits de gestion, y compris le rôle plateforme.
drop policy if exists novacab_team_update_admin_scope on public.team;
create policy novacab_team_update_admin_scope
on public.team
for update to authenticated
using (private.novacab_is_cabinet_admin(portefeuille_id))
with check (
  private.novacab_is_super_admin()
  or (
    private.novacab_is_cabinet_admin(portefeuille_id)
    and lower(coalesce(role, '')) <> 'super_admin'
    and not exists (select 1 from unnest(coalesce(roles, array[]::text[])) r where lower(r) = 'super_admin')
  )
);
