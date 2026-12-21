-- Les membres du cabinet peuvent consulter l'équipe, mais seuls les administrateurs
-- du cabinet (ou le Super Admin via le helper) peuvent créer/modifier/supprimer
-- les fiches des collaborateurs.
drop policy if exists novacab_all_cabinet_team on public.team;
drop policy if exists novacab_team_read_cabinet_scope on public.team;
drop policy if exists novacab_team_insert_admin_scope on public.team;
drop policy if exists novacab_team_update_admin_scope on public.team;
drop policy if exists novacab_team_delete_admin_scope on public.team;

create policy novacab_team_read_cabinet_scope
on public.team
for select to authenticated
using (is_super_admin() or portefeuille_id = current_portefeuille_id());

create policy novacab_team_insert_admin_scope
on public.team
for insert to authenticated
with check (private.novacab_is_cabinet_admin(portefeuille_id));

create policy novacab_team_update_admin_scope
on public.team
for update to authenticated
using (private.novacab_is_cabinet_admin(portefeuille_id))
with check (private.novacab_is_cabinet_admin(portefeuille_id));

create policy novacab_team_delete_admin_scope
on public.team
for delete to authenticated
using (private.novacab_is_cabinet_admin(portefeuille_id));
