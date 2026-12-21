-- Autorise la suppression d'une étape de modèle depuis le catalogue.
-- Les étapes déjà copiées dans des procédures restent intactes : la FK
-- source_template_step_id est ON DELETE SET NULL.
drop policy if exists pilotage_procedure_template_steps_delete on public.pilotage_procedure_template_steps;
create policy pilotage_procedure_template_steps_delete
on public.pilotage_procedure_template_steps
for delete to authenticated
using (
  exists (
    select 1
    from public.pilotage_procedure_templates p
    join public.team tm on tm.auth_user_id = auth.uid()
    where p.id = template_id
      and coalesce(tm.statut, 'actif') = 'actif'
      and (tm.role = 'super_admin' or tm.portefeuille_id = p.portefeuille_id)
  )
);
grant delete on public.pilotage_procedure_template_steps to authenticated;
