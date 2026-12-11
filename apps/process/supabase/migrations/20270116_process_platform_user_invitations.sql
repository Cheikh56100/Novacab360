-- NOVACAB PROCESS 0.6.238 — Invitations et rôles cumulables des utilisateurs plateforme
-- Migration additive : aucune policy RLS métier n'est modifiée.
-- A exécuter manuellement après revue ; jamais exécutée par le processus de livraison.

create table if not exists public.process_platform_user_invitations (
  id uuid primary key default gen_random_uuid(),
  team_member_id text not null,
  auth_user_id uuid not null,
  portefeuille_id text not null references public.portefeuilles(id) on delete restrict,
  email text not null,
  invited_by uuid not null,
  status text not null default 'sent' check (status in ('sent','accepted','revoked','failed')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz null,
  last_error text null,
  created_at timestamptz not null default now(),
  constraint process_platform_user_invitations_team_member_unique unique(team_member_id),
  constraint process_platform_user_invitations_auth_user_unique unique(auth_user_id)
);

create index if not exists process_platform_user_invitations_portfolio_idx
  on public.process_platform_user_invitations(portefeuille_id, invited_at desc);
create index if not exists process_platform_user_invitations_email_idx
  on public.process_platform_user_invitations(lower(email));

alter table public.process_platform_user_invitations enable row level security;
revoke all on table public.process_platform_user_invitations from public, anon, authenticated;
grant all on table public.process_platform_user_invitations to service_role;

-- La liste administrative restitue le rôle principal et les rôles complémentaires.
create or replace function public.process_platform_list_users()
returns table (
  membre_id text, nom text, email text, roles text[], statut text, cabinet text, compte boolean, derniere_connexion timestamptz
)
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform public.process_platform_assert_owner();
  update public.process_platform_user_invitations i
     set status = 'accepted', accepted_at = coalesce(i.accepted_at, now())
    from auth.users u
   where u.id = i.auth_user_id and u.email_confirmed_at is not null and i.status = 'sent';
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.users.list', 'users', '{}'::jsonb);
  return query
    select t.id::text, coalesce(t.nom,''), coalesce(t.email,u.email,''),
      array_remove(array[coalesce(t.role,'')] || coalesce(t.roles, array[]::text[]), ''),
      coalesce(t.statut,'actif'), coalesce(t.cabinet_nom,t.portefeuille_id::text,''),
      t.auth_user_id is not null, u.last_sign_in_at
    from public.team t left join auth.users u on u.id=t.auth_user_id
    order by coalesce(t.nom,''), coalesce(t.email,u.email,'');
end;
$$;

revoke all on function public.process_platform_list_users() from public, anon;
grant execute on function public.process_platform_list_users() to authenticated;
