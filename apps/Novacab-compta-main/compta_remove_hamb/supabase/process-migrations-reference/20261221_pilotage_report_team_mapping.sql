-- Corrige la correspondance des responsables dans les rapports Novacab Process.
-- Les dossiers stockent clients.data.responsable_id = team.id.
-- La fonction retourne toutes les fiches team du portefeuille courant, y compris
-- les collaborateurs sans compte Auth ou dont le statut n'est plus actif.
-- Elle est strictement en lecture seule sur les tables partagées Novacab.

create or replace function public.pilotage_list_portfolio_collaborators_v2()
returns table(team_member_id text, user_id uuid, display_name text, email text, role_name text)
language sql
security definer
stable
set search_path = public
as $$
  select
    tm.id::text,
    tm.auth_user_id,
    coalesce(nullif(trim(tm.nom), ''), nullif(trim(tm.email), ''), 'Collaborateur') as display_name,
    coalesce(tm.email, '') as email,
    coalesce(tm.role, '') as role_name
  from public.team tm
  where tm.portefeuille_id = (
    select own.portefeuille_id
    from public.team own
    where own.auth_user_id = auth.uid()
      and lower(coalesce(nullif(trim(own.statut), ''), 'actif')) = 'actif'
    order by case when own.role = 'super_admin' then 0 else 1 end, own.id
    limit 1
  )
  order by display_name, tm.id;
$$;

revoke all on function public.pilotage_list_portfolio_collaborators_v2() from public;
grant execute on function public.pilotage_list_portfolio_collaborators_v2() to authenticated;

comment on function public.pilotage_list_portfolio_collaborators_v2() is
'Lecture des identités team du portefeuille courant pour rapprocher clients.data.responsable_id avec team.id dans les rapports. Aucun accès en écriture aux tables Novacab.';
