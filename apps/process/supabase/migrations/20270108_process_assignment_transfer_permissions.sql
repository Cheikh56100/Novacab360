-- Sécurise les demandes de transfert interne et les affectations de collaborateurs.
begin;

create or replace function public.pilotage_can_manage_dossier_transfers(p_portefeuille_id text)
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
      and lower(coalesce(t.statut, 'actif')) = 'actif'
      and (
        lower(regexp_replace(trim(coalesce(t.role::text,'')), '[ -]+', '_', 'g')) in
          ('admin','super_admin','expert','directeur_mission','directeur_de_mission','chef_mission','chef_de_mission')
        or exists (
          select 1
          from jsonb_array_elements_text(
            case when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles) else '[]'::jsonb end
          ) r(role_name)
          where lower(regexp_replace(trim(r.role_name), '[ -]+', '_', 'g')) in
            ('admin','super_admin','expert','directeur_mission','directeur_de_mission','chef_mission','chef_de_mission')
        )
      )
  );
$$;
revoke all on function public.pilotage_can_manage_dossier_transfers(text) from public, anon;
grant execute on function public.pilotage_can_manage_dossier_transfers(text) to authenticated;

-- Les transferts internes sont réservés aux experts, directeurs et chefs de mission.
-- Les reprises externes conservent les droits de création historiques du portefeuille.
drop policy if exists pilotage_dossier_reprises_internal_insert_guard on public.pilotage_dossier_reprises;
create policy pilotage_dossier_reprises_internal_insert_guard
  on public.pilotage_dossier_reprises as restrictive for insert to authenticated
  with check (kind <> 'internal' or public.pilotage_can_manage_dossier_transfers(portefeuille_id));

drop policy if exists pilotage_dossier_reprises_internal_update_guard on public.pilotage_dossier_reprises;
create policy pilotage_dossier_reprises_internal_update_guard
  on public.pilotage_dossier_reprises as restrictive for update to authenticated
  using (kind <> 'internal' or public.pilotage_can_manage_dossier_transfers(portefeuille_id))
  with check (kind <> 'internal' or public.pilotage_can_manage_dossier_transfers(portefeuille_id));

-- Vérifie les deux identifiants réels de l'annuaire au moment de créer/modifier une passation.
create or replace function public.pilotage_validate_internal_transfer_members()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_from text;
  v_to text;
  v_count integer;
begin
  if new.kind <> 'internal' then return new; end if;
  v_from := nullif(trim(new.details->>'from_collaborator_id'), '');
  v_to := nullif(trim(new.details->>'to_collaborator_id'), '');
  if v_from is null or v_to is null then
    raise exception 'Un transfert interne exige deux collaborateurs sélectionnés dans l’annuaire.' using errcode = '23514';
  end if;
  if v_from = v_to then
    raise exception 'Le collaborateur sortant et le repreneur doivent être différents.' using errcode = '23514';
  end if;
  select count(*) into v_count
    from public.team t
   where t.id::text in (v_from, v_to)
     and t.portefeuille_id::text = new.portefeuille_id
     and lower(coalesce(t.statut, 'actif')) = 'actif';
  if v_count <> 2 then
    raise exception 'Un collaborateur est inactif, introuvable ou hors portefeuille.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.pilotage_validate_internal_transfer_members() from public, anon, authenticated;
drop trigger if exists pilotage_validate_internal_transfer_members on public.pilotage_dossier_reprises;
create trigger pilotage_validate_internal_transfer_members
before insert or update of kind, portefeuille_id, details on public.pilotage_dossier_reprises
for each row execute function public.pilotage_validate_internal_transfer_members();

-- Les plans d'action peuvent être créés par les profils de pilotage habilités.
drop policy if exists pilotage_action_plans_insert_manager_guard on public.pilotage_action_plans;
create policy pilotage_action_plans_insert_manager_guard
  on public.pilotage_action_plans as restrictive for insert to authenticated
  with check (public.pilotage_can_manage_dossier_transfers(portefeuille_id));

-- Le responsable de pilotage peut modifier tout plan du portefeuille ;
-- le créateur et le collaborateur affecté conservent la mise à jour de leur action.
drop policy if exists pilotage_action_plans_update on public.pilotage_action_plans;
create policy pilotage_action_plans_update on public.pilotage_action_plans
for update to authenticated
using (
  public.pilotage_can_manage_dossier_transfers(portefeuille_id)
  or created_by = auth.uid()
  or exists (select 1 from public.team t where t.auth_user_id = auth.uid() and t.id::text = pilotage_action_plans.assigned_to and t.portefeuille_id::text = pilotage_action_plans.portefeuille_id and lower(coalesce(t.statut,'actif')) = 'actif')
)
with check (
  updated_by = auth.uid()
  and exists (select 1 from public.team t where t.auth_user_id = auth.uid() and t.portefeuille_id::text = pilotage_action_plans.portefeuille_id and lower(coalesce(t.statut,'actif')) = 'actif')
);


-- Un créateur ou un collaborateur affecté peut faire évoluer le statut de son action,
-- mais ne peut pas réécrire son contenu, son responsable ou son portefeuille.
create or replace function public.pilotage_guard_action_plan_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.pilotage_can_manage_dossier_transfers(old.portefeuille_id) then
    if (to_jsonb(new) - array['status','updated_by','updated_at']) is distinct from
       (to_jsonb(old) - array['status','updated_by','updated_at']) then
      raise exception 'Seuls les profils de pilotage peuvent modifier le contenu ou l’affectation d’un plan d’action.' using errcode = '42501';
    end if;
    if new.updated_by is distinct from auth.uid() then
      raise exception 'Auteur de modification invalide.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.pilotage_guard_action_plan_update() from public, anon, authenticated;
drop trigger if exists pilotage_guard_action_plan_update on public.pilotage_action_plans;
create trigger pilotage_guard_action_plan_update
before update on public.pilotage_action_plans
for each row execute function public.pilotage_guard_action_plan_update();

commit;
