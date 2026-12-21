-- Reprise historique des factures MyUnisoft dans NOVACAB Facturation.
-- Les documents restent des factures NOVACAB ; les références d'origine sont conservées pour la traçabilité.
ALTER TABLE public.pilotage_invoices
  ADD COLUMN IF NOT EXISTS source_system text,
  ADD COLUMN IF NOT EXISTS source_reference text,
  ADD COLUMN IF NOT EXISTS source_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS pilotage_invoices_portfolio_source_reference_uidx
  ON public.pilotage_invoices (portefeuille_id, source_reference)
  WHERE source_reference IS NOT NULL;

COMMENT ON COLUMN public.pilotage_invoices.source_system IS 'Système source de la reprise historique, par exemple myunisoft_excel.';
COMMENT ON COLUMN public.pilotage_invoices.source_reference IS 'Référence déterministe du document source pour éviter les doubles imports.';
COMMENT ON COLUMN public.pilotage_invoices.source_metadata IS 'Métadonnées de traçabilité de la facture importée.';

GRANT SELECT (source_system, source_reference, source_metadata) ON public.pilotage_invoices TO authenticated;
GRANT INSERT (source_system, source_reference, source_metadata) ON public.pilotage_invoices TO authenticated;
GRANT UPDATE (source_system, source_reference, source_metadata) ON public.pilotage_invoices TO authenticated;
NOTIFY pgrst, 'reload schema';
