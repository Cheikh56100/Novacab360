-- APPLIQUÉE sur le projet « Pilotage Cabinet comptable » le 21/12/2026.
-- NOVACAB 360 0.8.188 — code APE / NAF de l'entreprise émettrice (Devis & facturation > Identité de l'entreprise).
-- Le code est affiché en pied des devis et factures (« APE : … ») et figé dans company_snapshot à l'émission.
alter table if exists public.pilotage_company_identity
  add column if not exists ape text;

-- Recharge le cache de schéma de l'API (sinon « Could not find the 'ape' column … in the schema cache »).
notify pgrst, 'reload schema';
