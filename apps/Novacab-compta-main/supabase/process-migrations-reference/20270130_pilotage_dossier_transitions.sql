-- Transitions de dossiers partagées entre Novacab Process et Novacab Compta.
-- La passation est obligatoire ; la prise d'effet est distincte de la demande.
begin;

create table if not exists public.pilotage_dossier_transitions (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  client_name text not null,
  assignment_key text not null check (assignment_key in ('collaborateur_id','collaborateurAssistant_id','chefMission_id','directeurMission_id')),
  previous_member_id text,
  previous_member_name text,
  new_member_id text not null,
  new_member_name text not null,
  effective_date date not null,
  reason text not null check (length(trim(reason)) > 0),
  handover jsonb not null default '{}'::jsonb,
  is_sensitive boolean not null default false,
  is_bulk boolean not null default false,
  batch_id uuid,
  status text not null default 'awaiting_handover'
    check (status in ('awaiting_handover','awaiting_validation','scheduled','rejected','applied')),
  created_by uuid not null references auth.users(id),
  created_by_name text,
  acknowledged_by uuid references auth.users(id),
  acknowledged_at timestamptz,
  validated_by uuid references auth.users(id),
  validated_at timestamptz,
  rejected_by uuid references auth.users(id),
  rejection_reason text,
  applied_by uuid references auth.users(id),
  applied_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.pilotage_client_assignment_history drop constraint if exists pilotage_client_assignment_history_assignment_key_check;
alter table public.pilotage_client_assignment_history add constraint pilotage_client_assignment_history_assignment_key_check
  check (assignment_key in ('collaborateur_id','collaborateurAssistant_id','chefMission_id','directeurMission_id'));

create index if not exists pilotage_dossier_transitions_portfolio_date_idx
  on public.pilotage_dossier_transitions(portefeuille_id,effective_date desc,created_at desc);
create index if not exists pilotage_dossier_transitions_recipient_idx
  on public.pilotage_dossier_transitions(portefeuille_id,new_member_id,status);

create table if not exists public.pilotage_dossier_transition_events (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  transition_id uuid not null references public.pilotage_dossier_transitions(id) on delete restrict,
  event_type text not null,
  description text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text,
  created_at timestamptz not null default now()
);
create index if not exists pilotage_dossier_transition_events_idx
  on public.pilotage_dossier_transition_events(portefeuille_id,transition_id,created_at desc);

-- Dépendance embarquée : certains projets n'ont pas encore appliqué la migration
-- historique 20270108_process_assignment_transfer_permissions.sql.
-- On définit ici le même contrôle de rôle afin que cette migration soit autonome.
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

alter table public.pilotage_dossier_transitions enable row level security;
alter table public.pilotage_dossier_transition_events enable row level security;

drop policy if exists pilotage_dossier_transitions_read on public.pilotage_dossier_transitions;
create policy pilotage_dossier_transitions_read on public.pilotage_dossier_transitions
for select to authenticated using (
  exists(select 1 from public.team t where t.auth_user_id=auth.uid()
    and t.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id
    and lower(coalesce(t.statut,'actif'))='actif'
    and (public.pilotage_can_manage_dossier_transfers(pilotage_dossier_transitions.portefeuille_id)
      or t.id::text in (coalesce(pilotage_dossier_transitions.previous_member_id,''),pilotage_dossier_transitions.new_member_id)
      or t.auth_user_id=pilotage_dossier_transitions.created_by))
  and exists(select 1 from public.clients c where c.id::text=pilotage_dossier_transitions.client_id
    and c.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id)
);
drop policy if exists pilotage_dossier_transitions_create on public.pilotage_dossier_transitions;
create policy pilotage_dossier_transitions_create on public.pilotage_dossier_transitions
for insert to authenticated with check (
  created_by=auth.uid()
  and exists(select 1 from public.team actor where actor.auth_user_id=auth.uid()
    and actor.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id
    and lower(coalesce(actor.statut,'actif'))='actif'
    and (public.pilotage_can_manage_dossier_transfers(pilotage_dossier_transitions.portefeuille_id)
      or actor.id::text=pilotage_dossier_transitions.previous_member_id))
  and exists(select 1 from public.clients c where c.id::text=pilotage_dossier_transitions.client_id
    and c.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id)
  and (previous_member_id is null or exists(select 1 from public.team p where p.id::text=previous_member_id and p.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id))
  and exists(select 1 from public.team n where n.id::text=new_member_id and n.portefeuille_id::text=pilotage_dossier_transitions.portefeuille_id and lower(coalesce(n.statut,'actif'))='actif')
  and new_member_id is distinct from previous_member_id
  and length(trim(coalesce(handover->>'work_in_progress',''))) > 0
  and length(trim(coalesce(handover->>'pending_items',''))) > 0
);
drop policy if exists pilotage_dossier_transitions_no_update on public.pilotage_dossier_transitions;
create policy pilotage_dossier_transitions_no_update on public.pilotage_dossier_transitions
for update to authenticated using (false) with check (false);
drop policy if exists pilotage_dossier_transitions_no_delete on public.pilotage_dossier_transitions;
create policy pilotage_dossier_transitions_no_delete on public.pilotage_dossier_transitions
for delete to authenticated using (false);

drop policy if exists pilotage_dossier_transition_events_read on public.pilotage_dossier_transition_events;
create policy pilotage_dossier_transition_events_read on public.pilotage_dossier_transition_events
for select to authenticated using (
 exists(select 1 from public.pilotage_dossier_transitions r where r.id=pilotage_dossier_transition_events.transition_id
   and r.portefeuille_id=pilotage_dossier_transition_events.portefeuille_id)
);
drop policy if exists pilotage_dossier_transition_events_no_write on public.pilotage_dossier_transition_events;
create policy pilotage_dossier_transition_events_no_write on public.pilotage_dossier_transition_events
for all to authenticated using (false) with check (false);
revoke all on public.pilotage_dossier_transitions from anon,authenticated;
revoke all on public.pilotage_dossier_transition_events from anon,authenticated;
grant select,insert on public.pilotage_dossier_transitions to authenticated;
grant select on public.pilotage_dossier_transition_events to authenticated;

create or replace function public.pilotage_guard_dossier_transition_insert()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.assignment_key in ('chefMission_id','directeurMission_id') then new.is_sensitive:=true; end if;
  return new;
end $$;
revoke all on function public.pilotage_guard_dossier_transition_insert() from public,anon,authenticated;
drop trigger if exists pilotage_guard_dossier_transition_insert on public.pilotage_dossier_transitions;
create trigger pilotage_guard_dossier_transition_insert before insert on public.pilotage_dossier_transitions
for each row execute function public.pilotage_guard_dossier_transition_insert();

create or replace function public.pilotage_transition_log_event()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_desc text;
begin
  v_desc := case new.status
    when 'awaiting_handover' then 'Demande de transition créée — passation attendue'
    when 'awaiting_validation' then 'Passation prise en compte — validation requise'
    when 'scheduled' then 'Transition validée et programmée'
    when 'rejected' then 'Transition refusée'
    when 'applied' then 'Nouvelle affectation appliquée'
    else 'État de transition modifié' end;
  insert into public.pilotage_dossier_transition_events(portefeuille_id,transition_id,event_type,description,actor_id,actor_name)
  values(new.portefeuille_id,new.id,case when tg_op='INSERT' then 'created' else new.status end,v_desc,
    coalesce(new.applied_by,new.rejected_by,new.validated_by,new.acknowledged_by,new.created_by),
    (select t.nom from public.team t where t.auth_user_id=coalesce(new.applied_by,new.rejected_by,new.validated_by,new.acknowledged_by,new.created_by)
      and t.portefeuille_id::text=new.portefeuille_id limit 1));
  return new;
end $$;
revoke all on function public.pilotage_transition_log_event() from public,anon,authenticated;
drop trigger if exists pilotage_transition_log_event on public.pilotage_dossier_transitions;
create trigger pilotage_transition_log_event after insert or update of status on public.pilotage_dossier_transitions
for each row execute function public.pilotage_transition_log_event();

create or replace function public.pilotage_dossier_transition_action(p_transition_id uuid,p_action text,p_reason text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.pilotage_dossier_transitions%rowtype; actor public.team%rowtype; v_key text; v_name_key text;
begin
  select * into r from public.pilotage_dossier_transitions where id=p_transition_id for update;
  if r.id is null then raise exception 'Transition introuvable.'; end if;
  select * into actor from public.team t where t.auth_user_id=auth.uid() and t.portefeuille_id::text=r.portefeuille_id
    and lower(coalesce(t.statut,'actif'))='actif' limit 1;
  if actor.id is null then raise exception 'Accès réservé à un membre actif du portefeuille.'; end if;

  if p_action='acknowledge' then
    if actor.id::text<>r.new_member_id then raise exception 'Seul le collaborateur repreneur peut confirmer la passation.'; end if;
    if r.status<>'awaiting_handover' then raise exception 'Cette passation n’attend plus de confirmation.'; end if;
    update public.pilotage_dossier_transitions set acknowledged_by=auth.uid(),acknowledged_at=now(),
      status=case when is_sensitive or is_bulk or (batch_id is not null and exists(select 1 from public.pilotage_dossier_transitions b where b.batch_id=pilotage_dossier_transitions.batch_id and b.id<>pilotage_dossier_transitions.id)) then 'awaiting_validation' else 'scheduled' end
      where id=r.id returning * into r;
  elsif p_action='validate' then
    if not public.pilotage_can_manage_dossier_transfers(r.portefeuille_id) then raise exception 'Validation réservée aux profils de pilotage habilités.'; end if;
    if r.created_by=auth.uid() then raise exception 'Le demandeur ne peut pas valider sa propre transition.'; end if;
    if r.status<>'awaiting_validation' then raise exception 'Cette transition ne nécessite pas de validation ou a déjà été traitée.'; end if;
    update public.pilotage_dossier_transitions set validated_by=auth.uid(),validated_at=now(),status='scheduled' where id=r.id returning * into r;
  elsif p_action='reject' then
    if not public.pilotage_can_manage_dossier_transfers(r.portefeuille_id) then raise exception 'Refus réservé aux profils de pilotage habilités.'; end if;
    if length(trim(coalesce(p_reason,'')))<5 then raise exception 'Un motif de refus détaillé est obligatoire.'; end if;
    if r.status not in ('awaiting_handover','awaiting_validation','scheduled') then raise exception 'Cette transition ne peut plus être refusée.'; end if;
    update public.pilotage_dossier_transitions set rejected_by=auth.uid(),rejection_reason=trim(p_reason),status='rejected' where id=r.id returning * into r;
  elsif p_action='apply' then
    if not public.pilotage_can_manage_dossier_transfers(r.portefeuille_id)
      and not (not r.is_sensitive and not r.is_bulk and r.batch_id is null and r.acknowledged_by=auth.uid()) then
      raise exception 'Application réservée au repreneur pour un transfert courant ou aux profils de pilotage habilités.';
    end if;
    if r.status<>'scheduled' then raise exception 'La transition doit être validée et programmée avant application.'; end if;
    if r.effective_date>current_date then raise exception 'La date d’effet n’est pas encore atteinte.'; end if;
    v_key:=r.assignment_key;
    v_name_key:=case v_key when 'collaborateur_id' then 'collab' when 'collaborateurAssistant_id' then 'collaborateurAssistant' when 'chefMission_id' then 'chefMission' else 'directeurMission' end;
    update public.clients c set data=coalesce(c.data,'{}'::jsonb)||jsonb_build_object(v_key,r.new_member_id,v_name_key,r.new_member_name)
      where c.id::text=r.client_id and c.portefeuille_id::text=r.portefeuille_id
        and nullif(coalesce(c.data->>v_key,c.data->>replace(v_key,'_id','Id')),'') is not distinct from r.previous_member_id;
    if not found then raise exception 'Dossier introuvable dans le portefeuille : affectation non modifiée.'; end if;
    insert into public.pilotage_client_assignment_history(portefeuille_id,client_id,assignment_key,previous_member_id,previous_member_name,new_member_id,new_member_name,changed_by,changed_by_name)
    values(r.portefeuille_id,r.client_id,r.assignment_key,r.previous_member_id,r.previous_member_name,r.new_member_id,r.new_member_name,auth.uid(),actor.nom);
    update public.pilotage_dossier_transitions set applied_by=auth.uid(),applied_at=now(),status='applied' where id=r.id returning * into r;
  else raise exception 'Action de transition inconnue.';
  end if;
  return jsonb_build_object('success',true,'status',r.status,'transition_id',r.id);
end $$;
revoke all on function public.pilotage_dossier_transition_action(uuid,text,text) from public,anon;
grant execute on function public.pilotage_dossier_transition_action(uuid,text,text) to authenticated;

comment on table public.pilotage_dossier_transitions is 'Référentiel commun des transitions de dossiers Novacab Process et Novacab Compta ; passation et historique obligatoires.';
notify pgrst,'reload schema';
commit;
