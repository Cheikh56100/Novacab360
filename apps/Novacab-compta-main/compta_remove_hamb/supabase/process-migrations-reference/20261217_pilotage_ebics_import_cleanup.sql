-- Suppression ciblée de la reprise initiale EBICS, sans toucher aux procédures manuelles.
-- La fonction ne cible que les procédures portant l'événement source exact de l'import initial.
create or replace function public.pilotage_delete_initial_ebics_import(
  p_portefeuille_id text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_deleted integer := 0;
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;

  select role into v_role
  from public.team
  where auth_user_id = v_user
    and coalesce(statut, 'actif') = 'actif'
  limit 1;

  if v_role is null then raise exception 'Profil Novacab actif introuvable.'; end if;
  if v_role <> 'super_admin' and not exists (
    select 1 from public.team
    where auth_user_id = v_user
      and portefeuille_id::text = p_portefeuille_id
      and coalesce(statut, 'actif') = 'actif'
  ) then raise exception 'Accès refusé à ce portefeuille.'; end if;

  delete from public.pilotage_procedures p
  where p.portefeuille_id::text = p_portefeuille_id
    and p.category = 'ebics'
    and exists (
      select 1 from public.pilotage_procedure_events e
      where e.procedure_id = p.id
        and e.event_type = 'imported'
        and e.payload->>'source' = 'tableau_ebics_2026-11-12'
    );

  get diagnostics v_deleted = row_count;
  return jsonb_build_object('deleted', v_deleted);
end;
$$;

revoke all on function public.pilotage_delete_initial_ebics_import(text) from public;
grant execute on function public.pilotage_delete_initial_ebics_import(text) to authenticated;
