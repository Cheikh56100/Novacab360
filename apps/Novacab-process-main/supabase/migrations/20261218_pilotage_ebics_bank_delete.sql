-- Autorise la suppression explicite d'une procédure dans le seul portefeuille de l'utilisateur.
-- Les tables enfants liées à procedure_id sont supprimées en cascade par leurs FK existantes.
-- Aucune table Novacab partagée (clients, team, portefeuilles) n'est modifiée.
drop policy if exists pilotage_procedures_delete on public.pilotage_procedures;
create policy pilotage_procedures_delete
on public.pilotage_procedures
for delete to authenticated
using (
  category = 'ebics'
  and ebics_bank_name is not null
  and exists (
    select 1
    from public.team tm
    where tm.auth_user_id = auth.uid()
      and coalesce(tm.statut, 'actif') = 'actif'
      and (tm.role = 'super_admin' or tm.portefeuille_id = public.pilotage_procedures.portefeuille_id)
  )
);
grant delete on public.pilotage_procedures to authenticated;
