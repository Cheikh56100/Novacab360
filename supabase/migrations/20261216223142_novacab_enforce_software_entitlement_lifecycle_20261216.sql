-- Empêche l'activation d'une licence cabinet pour un logiciel indisponible
-- ou ne disposant pas d'une route interne exploitable.
create or replace function private.novacab_guard_software_entitlement_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.is_enabled is true and not exists (
    select 1
    from public.novacab_platform_software s
    where s.slug = new.software_slug
      and s.is_active is true
      and s.lifecycle_status = 'available'
      and nullif(btrim(s.launch_path), '') is not null
      and left(s.launch_path, 1) = '/'
      and left(s.launch_path, 2) <> '//'
  ) then
    raise exception 'Ce logiciel ne peut pas être activé : il doit être actif, disponible et posséder un chemin de lancement interne.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists novacab_guard_software_entitlement_lifecycle on public.novacab_cabinet_software_access;
create trigger novacab_guard_software_entitlement_lifecycle
before insert or update of software_slug, is_enabled
on public.novacab_cabinet_software_access
for each row
execute function private.novacab_guard_software_entitlement_lifecycle();
