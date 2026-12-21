create or replace function private.novacab_guard_team_software_entitlement_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
begin
  if new.is_enabled is true and not exists (
    select 1
    from public.team t
    join public.portefeuilles p
      on p.id = t.portefeuille_id
     and p.is_active is true
    join public.novacab_cabinet_software_access ca
      on ca.portefeuille_id = t.portefeuille_id
     and ca.software_slug = new.software_slug
     and ca.is_enabled is true
    join public.novacab_platform_software s
      on s.slug = new.software_slug
     and s.is_active is true
     and s.lifecycle_status = 'available'
     and nullif(btrim(s.launch_path), '') is not null
     and left(s.launch_path, 1) = '/'
     and left(s.launch_path, 2) <> '//'
    where t.id = new.team_id
      and lower(coalesce(t.statut, 'actif')) = 'actif'
  ) then
    raise exception 'Cette habilitation individuelle ne peut pas être activée : le membre, le cabinet, la licence cabinet et le logiciel doivent être actifs et disponibles.'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;

drop trigger if exists novacab_guard_team_software_entitlement_lifecycle on public.novacab_team_software_access;
create trigger novacab_guard_team_software_entitlement_lifecycle
before insert or update of team_id, software_slug, is_enabled
on public.novacab_team_software_access
for each row execute function private.novacab_guard_team_software_entitlement_lifecycle();

create or replace function private.novacab_has_software_access(p_software_slug text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, private
as $function$
  select private.novacab_is_super_admin()
    or exists (
      select 1
      from public.team t
      join public.portefeuilles p
        on p.id = t.portefeuille_id
       and p.is_active is true
      join public.novacab_cabinet_software_access ca
        on ca.portefeuille_id = t.portefeuille_id
       and ca.software_slug = p_software_slug
       and ca.is_enabled = true
      join public.novacab_platform_software s
        on s.slug = ca.software_slug
       and s.is_active is true
       and s.lifecycle_status = 'available'
       and nullif(btrim(s.launch_path), '') is not null
       and left(s.launch_path, 1) = '/'
       and left(s.launch_path, 2) <> '//'
      left join public.novacab_team_software_access ta
        on ta.team_id = t.id
       and ta.software_slug = p_software_slug
      where t.auth_user_id = (select auth.uid())
        and lower(coalesce(t.statut, 'actif')) = 'actif'
        and coalesce(ta.is_enabled, true) = true
    );
$function$;

revoke all on function private.novacab_guard_team_software_entitlement_lifecycle() from public, anon, authenticated;
revoke all on function private.novacab_has_software_access(text) from public, anon;
grant execute on function private.novacab_has_software_access(text) to authenticated, service_role;
