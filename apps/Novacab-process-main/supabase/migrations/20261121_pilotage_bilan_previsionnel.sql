-- Planning prévisionnel des sorties de bilans, par dossier et par exercice.
-- Ajout non destructif : les dates réelles et historiques existantes sont conservées.
alter table public.pilotage_depots_bilans_exercices
  add column if not exists planned_exit_date date;

create index if not exists pilotage_depots_bilans_exercices_planned_exit_idx
  on public.pilotage_depots_bilans_exercices(portefeuille_id, exercise_year, planned_exit_date)
  where planned_exit_date is not null;
