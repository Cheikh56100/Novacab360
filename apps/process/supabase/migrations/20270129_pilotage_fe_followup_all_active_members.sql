begin;

-- Facturation électronique : tous les membres actifs du portefeuille
-- peuvent créer et modifier le suivi, y compris les collaborateurs.
-- La séparation entre portefeuilles et l'association au client sont conservées.

 drop policy if exists pilotage_fe_followup_insert on public.pilotage_fe_followup;
 drop policy if exists pilotage_fe_followup_update on public.pilotage_fe_followup;

create policy pilotage_fe_followup_insert
on public.pilotage_fe_followup
for insert
to authenticated
with check (
  created_by_user_id = auth.uid()
  and (
    public.is_super_admin()
    or exists (
      select 1
      from public.team t
      where t.auth_user_id = auth.uid()
        and coalesce(t.statut, 'actif') = 'actif'
        and t.portefeuille_id::text = pilotage_fe_followup.portefeuille_id
    )
  )
  and exists (
    select 1
    from public.clients c
    where c.id::text = pilotage_fe_followup.client_id
      and c.portefeuille_id::text = pilotage_fe_followup.portefeuille_id
  )
);

create policy pilotage_fe_followup_update
on public.pilotage_fe_followup
for update
to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1
    from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
      and t.portefeuille_id::text = pilotage_fe_followup.portefeuille_id
  )
)
with check (
  public.is_super_admin()
  or exists (
    select 1
    from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
      and t.portefeuille_id::text = pilotage_fe_followup.portefeuille_id
  )
);

-- La suppression reste réservée aux administrateurs : elle est destructive.
-- La lecture reste limitée aux membres actifs du portefeuille (politique existante).

notify pgrst, 'reload schema';
commit;
