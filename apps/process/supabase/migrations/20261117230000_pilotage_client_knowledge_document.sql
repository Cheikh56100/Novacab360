-- Fiche de connaissance client AXE-EXPERTS, rattachée à la fiche client existante.
-- Les valeurs restent dans le profil enrichi et ne dupliquent pas la table clients.
alter table public.pilotage_client_profiles
  add column if not exists client_knowledge jsonb not null default '{}'::jsonb;

-- Le type de document dédié permet de retrouver les versions générées dans l'espace documentaire.
