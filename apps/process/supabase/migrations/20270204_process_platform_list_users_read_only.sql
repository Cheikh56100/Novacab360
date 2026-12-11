-- NOVACAB PROCESS — Correctif du parcours d'invitation plateforme
-- Objet : empêcher la consultation de la liste des utilisateurs de valider une invitation.
-- La validation reste exclusivement effectuée par process_activate_invited_team_member()
-- après création effective du mot de passe.
-- Migration additive : ne modifie ni les données d'invitation, ni les politiques RLS.
-- À relire et tester en environnement non-production avant toute application.

begin;

create or replace function public.process_platform_list_users()
returns table (
  membre_id text,
  nom text,
  email text,
  roles text[],
  statut text,
  cabinet text,
  compte boolean,
  derniere_connexion timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Seul un propriétaire de la plateforme peut consulter cette liste.
  perform public.process_platform_assert_owner();

  -- La consultation est sans effet sur le cycle de vie des invitations.
  -- En particulier, ne jamais passer ici status de 'sent' à 'accepted'.
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.users.list', 'users', '{}'::jsonb);

  return query
    select
      t.id::text,
      coalesce(t.nom, ''),
      coalesce(t.email, u.email, ''),
      array_remove(array[coalesce(t.role, '')] || coalesce(t.roles, array[]::text[]), ''),
      coalesce(t.statut, 'actif'),
      coalesce(t.cabinet_nom, t.portefeuille_id::text, ''),
      t.auth_user_id is not null,
      u.last_sign_in_at
    from public.team t
    left join auth.users u on u.id = t.auth_user_id
    order by coalesce(t.nom, ''), coalesce(t.email, u.email, '');
end;
$$;

revoke all on function public.process_platform_list_users() from public, anon;
grant execute on function public.process_platform_list_users() to authenticated;

commit;
