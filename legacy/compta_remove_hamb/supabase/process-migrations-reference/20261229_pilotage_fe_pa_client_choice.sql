-- Novacab Process 0.6.85 — Facturation électronique : plateforme agréée (PA) choisie par le client.
-- Ajoute l'option « le client a choisi sa propre PA » au suivi complémentaire créé par
-- 20261228_pilotage_administration_fe_followup.sql (à appliquer avant). Migration additive et rejouable.
--
-- Quand pa_chosen_by_client est vrai, le nom de la plateforme devient facultatif (le cabinet ne la connaît pas
-- toujours) et le dossier compte comme « plateforme choisie ». L'inscription (pa_registered) reste suivie.

alter table public.pilotage_fe_followup
  add column if not exists pa_chosen_by_client boolean not null default false;

-- La contrainte d'origine exigeait un nom de plateforme pour marquer l'inscription.
-- Nouvelle règle : un nom OU un choix du client.
alter table public.pilotage_fe_followup drop constraint if exists pilotage_fe_followup_pa_registered_chk;
alter table public.pilotage_fe_followup
  add constraint pilotage_fe_followup_pa_registered_chk
  check (not pa_registered or pa_chosen_by_client or nullif(trim(coalesce(pa_name,'')),'') is not null);
