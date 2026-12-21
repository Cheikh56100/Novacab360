-- Autorise uniquement les responsables Process habilités à consulter les temps
-- du portefeuille pour le calcul de rentabilité. Les collaborateurs conservent
-- leurs politiques personnelles et aucune écriture Process n'est autorisée.

create index if not exists novacab_time_entries_profitability_idx
  on public.novacab_time_entries (portefeuille_id, entry_date, owner_id, client_id)
  where activity_scope = 'client';

create index if not exists novacab_time_validations_profitability_idx
  on public.novacab_time_week_validations (portefeuille_id, week_start, owner_id);

drop policy if exists novacab_time_entries_process_manager_select
  on public.novacab_time_entries;
create policy novacab_time_entries_process_manager_select
  on public.novacab_time_entries
  for select to authenticated
  using (public.process_can_manage_collaborator_costs(portefeuille_id));

drop policy if exists novacab_time_validations_process_manager_select
  on public.novacab_time_week_validations;
create policy novacab_time_validations_process_manager_select
  on public.novacab_time_week_validations
  for select to authenticated
  using (public.process_can_manage_collaborator_costs(portefeuille_id));
