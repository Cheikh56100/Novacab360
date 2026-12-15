-- Novacab Process 0.6.131 — correction du blocage d'enregistrement du suivi FE.
-- L'état d'inscription à l'annuaire est indépendant du nom de PA et de sa validation.
-- Une fiche peut être enregistrée avant que ces informations soient connues.
-- Migration additive, rejouable et sans suppression de données.

alter table public.pilotage_fe_followup
  drop constraint if exists pilotage_fe_followup_pa_registered_chk;
