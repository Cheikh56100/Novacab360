-- Suppression administrative d'un instantané Suivi Avis et de ses PDF associés.
CREATE OR REPLACE FUNCTION public.novacab_delete_tax_notice_import(p_import_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, storage, auth, pg_temp
AS $function$
DECLARE
  v_portefeuille_id text;
  v_deleted_objects integer := 0;
  v_deleted_imports integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Suppression réservée aux administrateurs.' USING ERRCODE = '42501';
  END IF;
  SELECT i.portefeuille_id INTO v_portefeuille_id
  FROM public.novacab_tax_notice_imports i
  WHERE i.id = p_import_id
    AND (public.is_super_admin() OR i.portefeuille_id = public.current_portefeuille_id());
  IF v_portefeuille_id IS NULL THEN
    RAISE EXCEPTION 'Import introuvable ou hors de votre portefeuille.' USING ERRCODE = 'P0002';
  END IF;
  DELETE FROM storage.objects o
  USING public.novacab_tax_notice_documents d
  WHERE d.import_id = p_import_id
    AND o.bucket_id = 'novacab-tax-notice-pdfs'
    AND o.name = d.object_path;
  GET DIAGNOSTICS v_deleted_objects = ROW_COUNT;
  DELETE FROM public.novacab_tax_notice_imports i
  WHERE i.id = p_import_id AND i.portefeuille_id = v_portefeuille_id;
  GET DIAGNOSTICS v_deleted_imports = ROW_COUNT;
  IF v_deleted_imports <> 1 THEN RAISE EXCEPTION 'La suppression de l’import n’a pas abouti.'; END IF;
  RETURN jsonb_build_object('success', true, 'import_id', p_import_id, 'deleted_imports', v_deleted_imports, 'deleted_storage_objects', v_deleted_objects);
END;
$function$;
REVOKE ALL ON FUNCTION public.novacab_delete_tax_notice_import(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.novacab_delete_tax_notice_import(uuid) TO authenticated;
COMMENT ON FUNCTION public.novacab_delete_tax_notice_import(uuid) IS 'Supprime un instantané Suivi Avis du portefeuille de l’administrateur, ses enregistrements et les PDF CFE associés.';
