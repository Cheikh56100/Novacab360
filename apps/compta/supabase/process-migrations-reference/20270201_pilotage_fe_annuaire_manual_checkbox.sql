-- Novacab — Facturation électronique : case unique « Annuaire » (saisie manuelle cabinet)
-- Remplace dans l’interface les anciennes notions « inscription déclarée » et « annuaire vérifié ».
-- Les anciennes colonnes et historiques sont conservés en base pour préserver les données antérieures.

begin;

alter table public.pilotage_fe_followup
  add column if not exists directory_registered boolean not null default false;

comment on column public.pilotage_fe_followup.directory_registered is
  'Case de suivi manuelle : société confirmée comme inscrite à l’annuaire par le cabinet.';

grant insert (directory_registered) on public.pilotage_fe_followup to authenticated;
grant update (directory_registered) on public.pilotage_fe_followup to authenticated;

notify pgrst, 'reload schema';
commit;
