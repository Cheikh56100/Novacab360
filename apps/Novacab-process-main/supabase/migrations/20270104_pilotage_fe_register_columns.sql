-- Novacab Process 0.6.128 — enrichissement du registre Facturation électronique.
-- Ajoute les champs métier du tableau SUIVIS LM FE AXE sans dupliquer les clients Novacab.
-- Les données d'identification et mots de passe OPCO ne sont volontairement pas stockés.

alter table public.pilotage_fe_followup
  add column if not exists entity text,
  add column if not exists client_code text,
  add column if not exists team_name text,
  add column if not exists sector text,
  add column if not exists naf_code text,
  add column if not exists legal_form text,
  add column if not exists pa_approved boolean,
  add column if not exists software_name_secondary text,
  add column if not exists quadra_myunisoft text,
  add column if not exists opco_account text;

comment on column public.pilotage_fe_followup.entity is 'Entité AXE / KOF / KAERUS du tableau de suivi FE';
comment on column public.pilotage_fe_followup.client_code is 'Code client tel que présenté dans le tableau FE';
comment on column public.pilotage_fe_followup.team_name is 'Équipe responsable du dossier';
comment on column public.pilotage_fe_followup.pa_approved is 'Indique si une plateforme agréée est identifiée/validée dans la colonne PA Agréée';
comment on column public.pilotage_fe_followup.quadra_myunisoft is 'Présence / affectation du dossier dans Quadra ou MyUnisoft';
comment on column public.pilotage_fe_followup.opco_account is 'Information de compte OPCO non secrète (hors identifiant et mot de passe)';

alter table public.pilotage_fe_followup drop constraint if exists pilotage_fe_followup_pa_registered_chk;
alter table public.pilotage_fe_followup
  add constraint pilotage_fe_followup_pa_registered_chk
  check (not pa_registered or pa_approved is true or nullif(trim(coalesce(pa_name,'')),'') is not null or pa_chosen_by_client);
