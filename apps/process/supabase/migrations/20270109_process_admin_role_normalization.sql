-- Aligne la résolution SQL du rôle Administration & Direction sur la normalisation du front.
-- Les permissions restent accordées par portefeuille et uniquement aux membres actifs.
create or replace function public.process_is_admin(p_portefeuille_id text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.team t
    where t.auth_user_id = auth.uid()
      and t.portefeuille_id::text = p_portefeuille_id
      and lower(trim(coalesce(t.statut, 'actif'))) = 'actif'
      and (
        lower(regexp_replace(trim(coalesce(t.role::text, '')), '[[:space:]-]+', '_', 'g'))
          in ('admin', 'super_admin', 'expert', 'direction', 'directeur', 'associe', 'associé')
        or exists (
          select 1
          from jsonb_array_elements_text(
            case
              when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles)
              else '[]'::jsonb
            end
          ) r(role_name)
          where lower(regexp_replace(trim(r.role_name), '[[:space:]-]+', '_', 'g'))
            in ('admin', 'super_admin', 'expert', 'direction', 'directeur', 'associe', 'associé')
        )
      )
  );
$$;
revoke all on function public.process_is_admin(text) from public, anon;
grant execute on function public.process_is_admin(text) to authenticated;
