-- Novacab Process — sécurité des lettres de mission : seuls les membres actifs
-- du cabinet disposent d'un portefeuille et de rôles dans les fonctions LDM.
-- Migration additive : aucune table, donnée ou policy existante n'est supprimée.

create or replace function public.pilotage_my_portefeuille()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select t.portefeuille_id::text
  from public.team t
  where t.auth_user_id = auth.uid()
    and lower(coalesce(t.statut, 'actif')) = 'actif'
  limit 1;
$$;

create or replace function public.pilotage_my_roles()
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select array_remove(
    array[t.role::text] || coalesce(
      (select array_agg(r.role_name)
       from jsonb_array_elements_text(
         case
           when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles)
           else '[]'::jsonb
         end
       ) as r(role_name)),
      '{}'::text[]
    ),
    null
  )
  from public.team t
  where t.auth_user_id = auth.uid()
    and lower(coalesce(t.statut, 'actif')) = 'actif'
  limit 1;
$$;

revoke all on function public.pilotage_my_portefeuille() from public, anon;
revoke all on function public.pilotage_my_roles() from public, anon;
grant execute on function public.pilotage_my_portefeuille() to authenticated;
grant execute on function public.pilotage_my_roles() to authenticated;
