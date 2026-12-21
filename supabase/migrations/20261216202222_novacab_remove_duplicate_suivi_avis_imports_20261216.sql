-- La persistance Suivi Avis existait déjà sous novacab_tax_notice_imports/records.
-- Retirer la table transitoire vide pour éviter deux référentiels concurrents.
drop table if exists public.suivi_avis_imports;
