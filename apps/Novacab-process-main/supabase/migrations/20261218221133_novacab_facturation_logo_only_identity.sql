-- Permet de n'afficher que le logo dans le bloc émetteur des PDF de facturation.
ALTER TABLE public.pilotage_company_identity
  ADD COLUMN IF NOT EXISTS logo_only boolean NOT NULL DEFAULT false;
