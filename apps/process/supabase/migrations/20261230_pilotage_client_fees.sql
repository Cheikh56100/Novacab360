-- NOVACAB PROCESS 0.6.98 — Honoraires comptables par dossier client.
-- Ajoute les données de connaissance client et d'honoraires au profil existant,
-- sans écraser les autres champs JSONB ni modifier les factures existantes.
alter table public.pilotage_client_profiles
  add column if not exists client_knowledge jsonb not null default '{}'::jsonb,
  add column if not exists honoraires jsonb not null default '{}'::jsonb;

comment on column public.pilotage_client_profiles.honoraires is
  'Honoraires contractuels du dossier : comptabilité annuelle HT/TTC, mensualisation et prestations de paie.';

notify pgrst, 'reload schema';
