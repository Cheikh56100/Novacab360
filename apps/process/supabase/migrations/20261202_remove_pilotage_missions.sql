-- Suppression du module autonome « Suivi des missions ».
-- Vérification préalable : ces deux tables ne sont référencées par aucun autre module.
drop trigger if exists pilotage_missions_touch_updated_at on public.pilotage_missions;
drop table if exists public.pilotage_mission_events;
drop table if exists public.pilotage_missions;
drop function if exists public.pilotage_missions_touch_updated_at();
