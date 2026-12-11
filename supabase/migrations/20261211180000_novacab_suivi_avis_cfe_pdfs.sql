-- NOVACAB 360 — Stockage privé des PDF CFE issus de l'extension Suivi Avis.
-- Les documents restent cloisonnés selon le portefeuille et les droits dossier existants.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('novacab-tax-notice-pdfs', 'novacab-tax-notice-pdfs', false, 15728640, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = ARRAY['application/pdf'];

CREATE TABLE IF NOT EXISTS public.novacab_tax_notice_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id uuid NOT NULL REFERENCES public.novacab_tax_notice_imports(id) ON DELETE CASCADE,
  portefeuille_id text NOT NULL REFERENCES public.portefeuilles(id) ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  siren text NOT NULL CHECK (siren ~ '^[0-9]{9}$'),
  avis_id text NOT NULL,
  tax_type text NOT NULL CHECK (tax_type = 'CFE'),
  tax_year text,
  file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 180),
  object_path text NOT NULL UNIQUE,
  byte_size bigint NOT NULL CHECK (byte_size BETWEEN 1 AND 15728640),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT novacab_tax_notice_documents_avis_uk UNIQUE (import_id, client_id, avis_id)
);

CREATE INDEX IF NOT EXISTS novacab_tax_notice_documents_client_idx
  ON public.novacab_tax_notice_documents (portefeuille_id, client_id, import_id, created_at DESC);

ALTER TABLE public.novacab_tax_notice_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS novacab_tax_notice_documents_select_scope ON public.novacab_tax_notice_documents;
CREATE POLICY novacab_tax_notice_documents_select_scope
ON public.novacab_tax_notice_documents FOR SELECT TO authenticated
USING (
  public.is_super_admin() OR (
    portefeuille_id = public.current_portefeuille_id()
    AND public.is_current_user_active()
    AND public.pilotage_can_access_client_id(portefeuille_id, client_id)
  )
);

DROP POLICY IF EXISTS novacab_tax_notice_documents_insert_scope ON public.novacab_tax_notice_documents;
CREATE POLICY novacab_tax_notice_documents_insert_scope
ON public.novacab_tax_notice_documents FOR INSERT TO authenticated
WITH CHECK (
  portefeuille_id = public.current_portefeuille_id()
  AND public.is_current_user_active()
  AND created_by = auth.uid()
  AND tax_type = 'CFE'
  AND public.pilotage_can_access_client_id(portefeuille_id, client_id)
  AND EXISTS (
    SELECT 1 FROM public.novacab_tax_notice_records r
    WHERE r.import_id = novacab_tax_notice_documents.import_id
      AND r.portefeuille_id = novacab_tax_notice_documents.portefeuille_id
      AND r.client_id = novacab_tax_notice_documents.client_id
      AND r.siren = novacab_tax_notice_documents.siren
  )
);

DROP POLICY IF EXISTS novacab_tax_notice_documents_delete_scope ON public.novacab_tax_notice_documents;
CREATE POLICY novacab_tax_notice_documents_delete_scope
ON public.novacab_tax_notice_documents FOR DELETE TO authenticated
USING (
  portefeuille_id = public.current_portefeuille_id()
  AND public.is_current_user_active()
  AND public.pilotage_can_access_client_id(portefeuille_id, client_id)
);

REVOKE ALL ON public.novacab_tax_notice_documents FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.novacab_tax_notice_documents TO authenticated;

-- L'objet n'est lisible/inscriptible que si une ligne de métadonnées autorisée
-- existe pour ce chemin exact. Aucun accès public ni URL permanente.
DROP POLICY IF EXISTS novacab_tax_notice_pdf_select_scope ON storage.objects;
CREATE POLICY novacab_tax_notice_pdf_select_scope
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'novacab-tax-notice-pdfs'
  AND EXISTS (
    SELECT 1 FROM public.novacab_tax_notice_documents d
    WHERE d.object_path = storage.objects.name
      AND d.portefeuille_id = public.current_portefeuille_id()
      AND public.pilotage_can_access_client_id(d.portefeuille_id, d.client_id)
  )
);

DROP POLICY IF EXISTS novacab_tax_notice_pdf_insert_scope ON storage.objects;
CREATE POLICY novacab_tax_notice_pdf_insert_scope
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'novacab-tax-notice-pdfs'
  AND EXISTS (
    SELECT 1 FROM public.novacab_tax_notice_documents d
    WHERE d.object_path = storage.objects.name
      AND d.portefeuille_id = public.current_portefeuille_id()
      AND d.created_by = auth.uid()
      AND public.pilotage_can_access_client_id(d.portefeuille_id, d.client_id)
  )
);

DROP POLICY IF EXISTS novacab_tax_notice_pdf_update_scope ON storage.objects;
CREATE POLICY novacab_tax_notice_pdf_update_scope
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'novacab-tax-notice-pdfs'
  AND EXISTS (
    SELECT 1 FROM public.novacab_tax_notice_documents d
    WHERE d.object_path = storage.objects.name
      AND d.portefeuille_id = public.current_portefeuille_id()
      AND public.pilotage_can_access_client_id(d.portefeuille_id, d.client_id)
  )
)
WITH CHECK (
  bucket_id = 'novacab-tax-notice-pdfs'
  AND EXISTS (
    SELECT 1 FROM public.novacab_tax_notice_documents d
    WHERE d.object_path = storage.objects.name
      AND d.portefeuille_id = public.current_portefeuille_id()
      AND public.pilotage_can_access_client_id(d.portefeuille_id, d.client_id)
  )
);

DROP POLICY IF EXISTS novacab_tax_notice_pdf_delete_scope ON storage.objects;
CREATE POLICY novacab_tax_notice_pdf_delete_scope
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'novacab-tax-notice-pdfs'
  AND EXISTS (
    SELECT 1 FROM public.novacab_tax_notice_documents d
    WHERE d.object_path = storage.objects.name
      AND d.portefeuille_id = public.current_portefeuille_id()
      AND public.pilotage_can_access_client_id(d.portefeuille_id, d.client_id)
  )
);

COMMENT ON TABLE public.novacab_tax_notice_documents IS
  'Métadonnées des PDF CFE importés depuis Suivi Avis; fichiers dans un bucket Storage privé, accès selon le périmètre dossier.';
