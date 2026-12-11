-- NOVACAB 360 — Publier uniquement les métadonnées d'import Suivi Avis.
-- Les enregistrements fiscaux détaillés ne sont volontairement pas publiés.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'novacab_tax_notice_imports'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.novacab_tax_notice_imports;
  END IF;
END;
$$;
