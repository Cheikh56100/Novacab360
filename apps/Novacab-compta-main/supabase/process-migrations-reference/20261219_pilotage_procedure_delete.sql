-- Autorise la suppression explicite des procédures du portefeuille de l’utilisateur.
-- Les enregistrements enfants liés par FK sont supprimés en cascade.
-- Les tables partagées Novacab (clients, team, portefeuilles) ne sont jamais modifiées.
drop policy if exists pilotage_procedures_delete on public.pilotage_procedures;
create policy pilotage_procedures_delete
on public.pilotage_procedures
for delete to authenticated
using (
  exists (
    select 1
    from public.team tm
    where tm.auth_user_id = auth.uid()
      and coalesce(tm.statut, 'actif') = 'actif'
      and (tm.role = 'super_admin' or tm.portefeuille_id = public.pilotage_procedures.portefeuille_id)
  )
);
grant delete on public.pilotage_procedures to authenticated;
