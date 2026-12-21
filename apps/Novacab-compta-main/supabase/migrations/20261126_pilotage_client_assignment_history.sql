-- Historique partagé des affectations de collaborateurs aux dossiers clients.
-- Les données courantes restent dans clients.data pour compatibilité avec les deux applications.
create table if not exists public.pilotage_client_assignment_history (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  assignment_key text not null check (assignment_key in ('collaborateur_id','collaborateurAssistant_id','chefMission_id')),
  previous_member_id text,
  previous_member_name text,
  new_member_id text,
  new_member_name text,
  changed_by uuid references auth.users(id) on delete set null,
  changed_by_name text,
  changed_at timestamptz not null default now()
);
create index if not exists pilotage_client_assignment_history_lookup_idx
  on public.pilotage_client_assignment_history(portefeuille_id, client_id, changed_at desc);
alter table public.pilotage_client_assignment_history enable row level security;
drop policy if exists pilotage_client_assignment_history_read on public.pilotage_client_assignment_history;
create policy pilotage_client_assignment_history_read on public.pilotage_client_assignment_history
  for select to authenticated using (
    exists (select 1 from public.team t where t.auth_user_id=auth.uid()
      and coalesce(t.statut,'actif')='actif'
      and t.portefeuille_id::text=pilotage_client_assignment_history.portefeuille_id)
    and exists (select 1 from public.clients c where c.id::text=pilotage_client_assignment_history.client_id
      and c.portefeuille_id::text=pilotage_client_assignment_history.portefeuille_id)
  );
drop policy if exists pilotage_client_assignment_history_insert on public.pilotage_client_assignment_history;
create policy pilotage_client_assignment_history_insert on public.pilotage_client_assignment_history
  for insert to authenticated with check (
    changed_by=auth.uid()
    and exists (select 1 from public.team t where t.auth_user_id=auth.uid()
      and coalesce(t.statut,'actif')='actif'
      and t.portefeuille_id::text=pilotage_client_assignment_history.portefeuille_id)
    and exists (select 1 from public.clients c where c.id::text=pilotage_client_assignment_history.client_id
      and c.portefeuille_id::text=pilotage_client_assignment_history.portefeuille_id)
    and (previous_member_id is null or exists (select 1 from public.team p where p.id::text=previous_member_id and p.portefeuille_id::text=pilotage_client_assignment_history.portefeuille_id))
    and (new_member_id is null or exists (select 1 from public.team n where n.id::text=new_member_id and n.portefeuille_id::text=pilotage_client_assignment_history.portefeuille_id and coalesce(n.statut,'actif')='actif'))
  );
revoke all on public.pilotage_client_assignment_history from anon;
grant select, insert on public.pilotage_client_assignment_history to authenticated;
comment on table public.pilotage_client_assignment_history is 'Historique immuable des affectations et transferts de collaborateurs sur les dossiers Novacab.';
notify pgrst, 'reload schema';

-- Mise à jour atomique du dossier et de son historique, avec contrôle du rôle côté serveur.
create or replace function public.pilotage_set_client_assignment(
  p_client_id text, p_portefeuille_id text, p_assignment_key text, p_new_member_id text default null
) returns jsonb
language plpgsql security definer set search_path=public
as $$
declare
  actor public.team%rowtype;
  target public.team%rowtype;
  dossier public.clients%rowtype;
  old_id text;
  old_name text;
  new_name text;
  name_key text;
begin
  select * into actor from public.team t where t.auth_user_id=auth.uid()
    and t.portefeuille_id::text=p_portefeuille_id and coalesce(t.statut,'actif')='actif'
    order by t.id limit 1;
  if actor.id is null then raise exception 'Accès refusé : membre actif du portefeuille requis.'; end if;
  if lower(replace(coalesce(actor.role,''),' ','_')) not in
    ('admin','super_admin','expert','directeur_mission','directeur_de_mission','chef_mission','chef_de_mission') then
    raise exception 'Votre rôle ne permet pas de modifier les affectations du dossier.';
  end if;
  if p_assignment_key not in ('collaborateur_id','collaborateurAssistant_id','chefMission_id') then
    raise exception 'Type d’affectation non autorisé.';
  end if;
  select * into dossier from public.clients c where c.id::text=p_client_id
    and c.portefeuille_id::text=p_portefeuille_id for update;
  if dossier.id is null then raise exception 'Dossier introuvable dans ce portefeuille.'; end if;
  if p_new_member_id is not null then
    select * into target from public.team t where t.id::text=p_new_member_id
      and t.portefeuille_id::text=p_portefeuille_id and coalesce(t.statut,'actif')='actif';
    if target.id is null then raise exception 'Le collaborateur sélectionné est inactif ou hors portefeuille.'; end if;
    new_name := target.nom;
  end if;
  name_key := case p_assignment_key when 'collaborateur_id' then 'collab'
    when 'collaborateurAssistant_id' then 'collaborateurAssistant' else 'chefMission' end;
  old_id := nullif(coalesce(dossier.data->>p_assignment_key,
    dossier.data->>replace(p_assignment_key,'_id','Id')),'');
  old_name := nullif(coalesce(dossier.data->>name_key,''),'');
  if old_id is not distinct from p_new_member_id then
    return jsonb_build_object('success',true,'unchanged',true);
  end if;
  update public.clients set data = coalesce(dossier.data,'{}'::jsonb) ||
    jsonb_build_object(p_assignment_key,p_new_member_id,name_key,new_name)
    where id=dossier.id;
  insert into public.pilotage_client_assignment_history(
    portefeuille_id,client_id,assignment_key,previous_member_id,previous_member_name,
    new_member_id,new_member_name,changed_by,changed_by_name
  ) values (
    p_portefeuille_id,p_client_id,p_assignment_key,old_id,old_name,
    p_new_member_id,new_name,auth.uid(),actor.nom
  );
  return jsonb_build_object('success',true,'previous_member_id',old_id,'new_member_id',p_new_member_id);
end;
$$;
revoke all on function public.pilotage_set_client_assignment(text,text,text,text) from public, anon;
grant execute on function public.pilotage_set_client_assignment(text,text,text,text) to authenticated;
