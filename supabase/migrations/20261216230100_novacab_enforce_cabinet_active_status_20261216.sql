create or replace function public.current_portefeuille_id()
returns text language sql stable security definer set search_path to 'pg_catalog','public','auth','pg_temp'
as $function$
  select t.portefeuille_id::text
  from public.team t
  join public.portefeuilles p on p.id=t.portefeuille_id and p.is_active=true
  where t.auth_user_id=auth.uid()
    and lower(coalesce(t.statut,'actif'))='actif'
  order by t.created_at asc limit 1;
$function$;

create or replace function public.is_current_user_in_portefeuille(target_portefeuille_id text)
returns boolean language sql stable security definer set search_path to 'public','pg_temp'
as $function$
  select public.is_super_admin() or exists (
    select 1 from public.team t join public.portefeuilles p on p.id=t.portefeuille_id and p.is_active=true
    where t.auth_user_id=auth.uid() and t.statut='actif' and t.portefeuille_id=target_portefeuille_id
  );
$function$;

create or replace function private.novacab_is_cabinet_admin(p_portefeuille_id text)
returns boolean language sql stable security definer set search_path to 'pg_catalog','public','auth','private'
as $function$
  select private.novacab_is_super_admin() or exists (
    select 1 from public.team t join public.portefeuilles p on p.id=t.portefeuille_id and p.is_active=true
    where t.auth_user_id=(select auth.uid()) and lower(coalesce(t.statut,'actif'))='actif'
      and t.portefeuille_id=p_portefeuille_id and lower(coalesce(t.role,''))='admin'
  );
$function$;

create or replace function private.novacab_is_cabinet_member(p_portefeuille_id text)
returns boolean language sql stable security definer set search_path to 'pg_catalog','public','auth','private'
as $function$
  select exists (
    select 1 from public.team t join public.portefeuilles p on p.id=t.portefeuille_id and p.is_active=true
    where t.auth_user_id=(select auth.uid()) and lower(coalesce(t.statut,'actif'))='actif'
      and t.portefeuille_id=p_portefeuille_id
  );
$function$;

create or replace function public._novacab_active_cabinet_member(p_portefeuille_id text)
returns boolean language sql stable security definer set search_path to 'public','auth','pg_temp'
as $function$
  select public.is_super_admin() or exists (
    select 1 from public.team t join public.portefeuilles p on p.id=t.portefeuille_id and p.is_active=true
    where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif'
      and t.portefeuille_id::text=p_portefeuille_id::text
      and t.portefeuille_id::text=public.current_portefeuille_id()::text
  );
$function$;
