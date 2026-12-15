-- NOVACAB COMPTA — Suppression définitive et sécurisée des tâches.
-- Supprime également les relances automation_runs et les notifications liées.
-- L'utilisateur doit être membre actif du portefeuille et être créateur,
-- responsable de la tâche, ou disposer d'un rôle de direction/admin.

begin;

create or replace function public.novacab_delete_task(p_task_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_task public.tasks%rowtype;
  v_member public.team%rowtype;
  v_is_admin boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise pour supprimer une tâche.' using errcode = '42501';
  end if;

  select * into v_task
  from public.tasks
  where id = p_task_id
  for update;

  if not found then
    raise exception 'Tâche introuvable ou déjà supprimée.' using errcode = 'P0002';
  end if;

  select * into v_member
  from public.team
  where auth_user_id = auth.uid()
    and portefeuille_id = v_task.portefeuille_id
    and coalesce(statut, 'actif') = 'actif'
  order by created_at asc
  limit 1;

  if not found then
    raise exception 'Vous ne disposez pas d''un accès actif à ce portefeuille.' using errcode = '42501';
  end if;

  v_is_admin := lower(coalesce(v_member.role, '')) in
      ('admin','super_admin','expert','associe','associé','direction','directeur','directeur_mission')
    or coalesce(v_member.roles, array[]::text[]) &&
      array['admin','super_admin','expert','associe','associé','direction','directeur','directeur_mission']::text[];

  if not v_is_admin
     and coalesce(v_task.created_by::text, '') <> auth.uid()::text
     and coalesce(v_task.responsable_id, v_task.assignee_id, '') <> coalesce(v_member.id, '') then
    raise exception 'Seul le créateur, le responsable ou un profil autorisé peut supprimer cette tâche.' using errcode = '42501';
  end if;

  -- Les notifications sont repérées par leur action JSON ; la suppression est
  -- effectuée côté serveur afin de nettoyer aussi celles destinées aux autres membres.
  delete from public.notifications n
  where n.portefeuille_id = v_task.portefeuille_id
    and n.action ->> 'entity_type' = 'task'
    and n.action ->> 'entity_id' = v_task.id::text;

  delete from public.automation_runs ar
  where ar.portefeuille_id = v_task.portefeuille_id
    and ar.entity_type = 'task'
    and ar.entity_id = v_task.id::text;

  delete from public.tasks t where t.id = v_task.id;
end;
$$;

revoke all on function public.novacab_delete_task(uuid) from public, anon;
grant execute on function public.novacab_delete_task(uuid) to authenticated, service_role;

commit;
