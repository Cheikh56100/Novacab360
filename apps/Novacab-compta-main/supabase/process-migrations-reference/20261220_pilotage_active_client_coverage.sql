-- Statut dossier Novacab comme référence + suspension réversible des procédures.
-- Additif : aucune modification des tables partagées clients/team/portefeuilles.

alter table public.pilotage_procedures
  add column if not exists status_before_suspension text,
  add column if not exists suspended_at timestamptz,
  add column if not exists suspension_reason text;

alter table public.pilotage_procedures
  drop constraint if exists pilotage_procedures_status_check;
alter table public.pilotage_procedures
  add constraint pilotage_procedures_status_check
  check (status in ('draft','in_progress','blocked','completed','cancelled','archived','suspended'));

create index if not exists pilotage_procedures_suspended_idx
  on public.pilotage_procedures(portefeuille_id, suspended_at)
  where status='suspended';

-- Empêche toute création (ou réactivation manuelle) sur un dossier Novacab non actif.
create or replace function public.pilotage_guard_active_client()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_status text;
begin
  if new.client_id is null then return new; end if;
  select lower(coalesce(nullif(c.data->>'statutDossier',''), 'actif'))
    into v_status
  from public.clients c
  where c.id::text=new.client_id
    and c.portefeuille_id::text=new.portefeuille_id;
  if not found then
    raise exception 'Dossier Novacab introuvable dans ce portefeuille.';
  end if;
  if v_status <> 'actif' and new.status <> 'suspended' then
    raise exception 'Ce dossier Novacab est % : aucune procédure ne peut être créée ou réactivée.', v_status;
  end if;
  return new;
end; $$;

drop trigger if exists pilotage_procedures_guard_active_client on public.pilotage_procedures;
create trigger pilotage_procedures_guard_active_client
before insert or update of client_id, portefeuille_id, status
on public.pilotage_procedures
for each row execute function public.pilotage_guard_active_client();

-- Suspend les procédures opérationnelles en cours lors d'un passage inactif/transfert.
-- Les procédures terminées/annulées/archivées restent inchangées.
create or replace function public.pilotage_sync_client_status()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_old text; v_new text;
begin
  v_old := lower(coalesce(nullif(old.data->>'statutDossier',''), 'actif'));
  v_new := lower(coalesce(nullif(new.data->>'statutDossier',''), 'actif'));
  if v_old is not distinct from v_new then return new; end if;

  if v_new <> 'actif' then
    update public.pilotage_procedures p
       set status_before_suspension=p.status,
           status='suspended',
           suspended_at=now(),
           suspension_reason='Dossier Novacab passé au statut ' || v_new,
           updated_by=coalesce(auth.uid(), p.updated_by)
     where p.client_id=new.id::text
       and p.portefeuille_id=new.portefeuille_id::text
       and p.status in ('draft','in_progress','blocked');
  elsif v_old <> 'actif' and v_new='actif' then
    update public.pilotage_procedures p
       set status=coalesce(nullif(p.status_before_suspension,''),'in_progress'),
           status_before_suspension=null,
           suspended_at=null,
           suspension_reason=null,
           updated_by=coalesce(auth.uid(), p.updated_by)
     where p.client_id=new.id::text
       and p.portefeuille_id=new.portefeuille_id::text
       and p.status='suspended';
  end if;
  return new;
end; $$;

drop trigger if exists novacab_client_status_sync_pilotage on public.clients;
create trigger novacab_client_status_sync_pilotage
after update of data on public.clients
for each row execute function public.pilotage_sync_client_status();

-- Mapping fiable entre clients.data.responsable_id (team.id) et auth.users.id.
create or replace function public.pilotage_list_portfolio_collaborators_v2()
returns table(team_member_id text, user_id uuid, display_name text, email text, role_name text)
language sql security definer set search_path=public stable as $$
  select tm.id::text, tm.auth_user_id,
         coalesce(nullif(trim(tm.nom),''), nullif(trim(tm.email),''), 'Collaborateur') as display_name,
         coalesce(tm.email,'') as email, coalesce(tm.role,'') as role_name
  from public.team tm
  where tm.auth_user_id is not null
    and coalesce(tm.statut,'actif')='actif'
    and tm.portefeuille_id = (
      select own.portefeuille_id from public.team own
      where own.auth_user_id=auth.uid() and coalesce(own.statut,'actif')='actif'
      order by own.id limit 1
    )
  order by display_name;
$$;
revoke all on function public.pilotage_list_portfolio_collaborators_v2() from public;
grant execute on function public.pilotage_list_portfolio_collaborators_v2() to authenticated;

-- Une procédure suspendue reste consultable mais ses étapes, commentaires et pièces jointes
-- ne peuvent plus être modifiés tant que le dossier Novacab n'est pas réactivé.
drop policy if exists pilotage_procedure_steps_insert on public.pilotage_procedure_steps;
create policy pilotage_procedure_steps_insert on public.pilotage_procedure_steps for insert to authenticated
with check (exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.status<>'suspended' and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));
drop policy if exists pilotage_procedure_steps_update on public.pilotage_procedure_steps;
create policy pilotage_procedure_steps_update on public.pilotage_procedure_steps for update to authenticated
using (exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.status<>'suspended' and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)))
with check (exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.status<>'suspended' and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

drop policy if exists pilotage_procedure_comments_insert on public.pilotage_procedure_comments;
create policy pilotage_procedure_comments_insert on public.pilotage_procedure_comments for insert to authenticated
with check (created_by=auth.uid() and exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_comments.portefeuille_id and p.status<>'suspended' and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

drop policy if exists pilotage_procedure_attachments_insert on public.pilotage_procedure_attachments;
create policy pilotage_procedure_attachments_insert on public.pilotage_procedure_attachments for insert to authenticated
with check (uploaded_by=auth.uid() and exists (select 1 from public.pilotage_procedures p join public.team tm on tm.auth_user_id=auth.uid() where p.id=procedure_id and p.portefeuille_id=pilotage_procedure_attachments.portefeuille_id and p.status<>'suspended' and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=p.portefeuille_id)));

drop policy if exists pilotage_procedures_update on public.pilotage_procedures;
create policy pilotage_procedures_update on public.pilotage_procedures for update to authenticated
using (status<>'suspended' and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedures.portefeuille_id)))
with check (status<>'suspended' and updated_by=auth.uid() and exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() and coalesce(tm.statut,'actif')='actif' and (tm.role='super_admin' or tm.portefeuille_id=public.pilotage_procedures.portefeuille_id)));
