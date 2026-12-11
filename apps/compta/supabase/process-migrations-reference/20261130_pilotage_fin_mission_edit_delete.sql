-- Modification et suppression logique des demandes de fin de mission.
-- Les lignes et leur journal restent conservés pour préserver la traçabilité.
alter table public.pilotage_fins_mission
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references auth.users(id);

alter table public.pilotage_fin_mission_events
  drop constraint if exists pilotage_fin_mission_events_event_type_check;
alter table public.pilotage_fin_mission_events
  add constraint pilotage_fin_mission_events_event_type_check
  check (event_type in ('created','updated','status_changed','note','deleted'));

-- L'UPDATE existant autorise déjà les changements sous contrôle du portefeuille.
-- Aucun droit DELETE n'est accordé : suppression logique uniquement.
 grant select,insert,update on public.pilotage_fins_mission to authenticated;
