-- Empêche les administrateurs de cabinet de promouvoir un membre en Super Admin,
-- de rattacher un autre compte Auth ou de déplacer un membre vers un autre cabinet.
create or replace function private.novacab_guard_team_admin_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private
as $$
begin
  -- Les Edge Functions de confiance utilisent le rôle service_role.
  if auth.role() = 'service_role' or private.novacab_is_super_admin() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if tg_op = 'INSERT' then
    if not private.novacab_is_cabinet_admin(new.portefeuille_id) then
      raise exception 'Création du membre non autorisée.' using errcode = '42501';
    end if;
    if new.auth_user_id is not null then
      raise exception 'Un administrateur de cabinet ne peut pas rattacher directement un compte Auth.' using errcode = '42501';
    end if;
    if lower(coalesce(new.role, '')) = 'super_admin'
       or exists (select 1 from unnest(coalesce(new.roles, array[]::text[])) r where lower(r) = 'super_admin') then
      raise exception 'Le rôle Super Admin est réservé à la plateforme.' using errcode = '42501';
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if not private.novacab_is_cabinet_admin(old.portefeuille_id) then
      raise exception 'Modification du membre non autorisée.' using errcode = '42501';
    end if;
    if new.portefeuille_id is distinct from old.portefeuille_id then
      raise exception 'Un administrateur de cabinet ne peut pas transférer un membre vers un autre cabinet.' using errcode = '42501';
    end if;
    if new.auth_user_id is distinct from old.auth_user_id then
      raise exception 'Un administrateur de cabinet ne peut pas rattacher un compte utilisateur à un autre membre.' using errcode = '42501';
    end if;
    if lower(coalesce(new.role, '')) = 'super_admin'
       or exists (select 1 from unnest(coalesce(new.roles, array[]::text[])) r where lower(r) = 'super_admin') then
      raise exception 'Le rôle Super Admin est réservé à la plateforme.' using errcode = '42501';
    end if;
    return new;
  end if;

  return old;
end;
$$;

drop trigger if exists novacab_guard_team_admin_update on public.team;
drop trigger if exists novacab_guard_team_admin_write on public.team;
create trigger novacab_guard_team_admin_write
before insert or update on public.team
for each row execute function private.novacab_guard_team_admin_write();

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
