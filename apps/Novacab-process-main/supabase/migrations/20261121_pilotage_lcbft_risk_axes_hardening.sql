-- Évaluation des risques v2 — durcissement des garde-fous côté base.
-- À appliquer après 20261115_pilotage_lcbft_risk_assessment.sql, sur une base isolée d'abord.
-- Ne modifie aucune donnée existante : les contraintes sont créées NOT VALID (elles s'appliquent
-- aux nouvelles écritures, pas aux évaluations déjà enregistrées).

-- 1. Un axe jamais évalué ne doit plus être enregistré par défaut comme « faible ».
--    Le client envoie désormais les quatre axes ; l'ancien défaut est supprimé.
alter table public.lcbft_risk_assessments alter column axis_levels drop default;

-- 2. Les quatre axes sont obligatoires et ne prennent que des niveaux connus.
alter table public.lcbft_risk_assessments drop constraint if exists lcbft_risk_assessment_axis_levels_valid;
alter table public.lcbft_risk_assessments add constraint lcbft_risk_assessment_axis_levels_valid check (
  axis_levels ?& array['localisation','mission','activite','client']
  and axis_levels->>'localisation' in ('low','moderate','high')
  and axis_levels->>'mission'      in ('low','moderate','high')
  and axis_levels->>'activite'     in ('low','moderate','high')
  and axis_levels->>'client'       in ('low','moderate','high')
) not valid;

-- 3. Un risque élevé est incompatible avec une vigilance simplifiée (miroir de la règle de l'interface).
alter table public.lcbft_risk_assessments drop constraint if exists lcbft_risk_assessment_high_not_simplified;
alter table public.lcbft_risk_assessments add constraint lcbft_risk_assessment_high_not_simplified check (
  not (risk_level = 'high' and vigilance_level = 'simplified')
) not valid;
