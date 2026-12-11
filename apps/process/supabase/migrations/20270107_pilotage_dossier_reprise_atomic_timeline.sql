-- Garantit que chaque création et changement de statut est journalisé
-- dans la même transaction que la reprise : aucun état ne peut être modifié
-- sans que sa chronologie correspondante soit enregistrée.
create or replace function public.pilotage_log_dossier_reprise_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_description text;
begin
  if tg_op = 'INSERT' then
    v_description := case
      when new.kind = 'external' then 'Création d’une reprise externe'
      else 'Création d’un transfert interne'
    end;
    insert into public.pilotage_dossier_reprise_events
      (portefeuille_id, reprise_id, event_type, to_status, description, created_by)
    values
      (new.portefeuille_id, new.id, 'created', new.status, v_description, new.created_by);
    return new;
  end if;

  if old.status is distinct from new.status then
    v_description := 'Statut modifié : ' ||
      case old.status when 'pending' then 'À contrôler' when 'in_progress' then 'En cours' when 'completed' then 'Terminée' else old.status end ||
      ' → ' ||
      case new.status when 'pending' then 'À contrôler' when 'in_progress' then 'En cours' when 'completed' then 'Terminée' else new.status end;
    insert into public.pilotage_dossier_reprise_events
      (portefeuille_id, reprise_id, event_type, from_status, to_status, description, created_by)
    values
      (new.portefeuille_id, new.id, 'status_changed', old.status, new.status, v_description, new.updated_by);
  end if;
  return new;
end;
$$;

revoke all on function public.pilotage_log_dossier_reprise_event() from public, anon, authenticated;
drop trigger if exists pilotage_dossier_reprise_timeline_trigger on public.pilotage_dossier_reprises;
create trigger pilotage_dossier_reprise_timeline_trigger
after insert or update of status on public.pilotage_dossier_reprises
for each row execute function public.pilotage_log_dossier_reprise_event();

-- Backfill des reprises créées avant la mise en place du déclencheur.
insert into public.pilotage_dossier_reprise_events
  (portefeuille_id, reprise_id, event_type, to_status, description, created_by, created_at)
select r.portefeuille_id, r.id, 'created', r.status,
       case when r.kind = 'external' then 'Reprise externe déjà enregistrée' else 'Transfert interne déjà enregistré' end,
       r.created_by, r.created_at
from public.pilotage_dossier_reprises r
where not exists (
  select 1 from public.pilotage_dossier_reprise_events e
  where e.reprise_id = r.id and e.event_type = 'created'
);
