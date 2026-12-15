-- Suivi des dépôts de bilans : accès en écriture à tous les membres actifs du cabinet.
-- La portée reste strictement limitée au portefeuille du membre authentifié.

DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('pilotage_depots_bilans', 'pilotage_depots_bilans_exercices')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

CREATE POLICY pilotage_depots_bilans_select ON public.pilotage_depots_bilans
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans.portefeuille_id)
  AND EXISTS (SELECT 1 FROM public.clients c
    WHERE c.id::text=pilotage_depots_bilans.client_id
      AND c.portefeuille_id::text=pilotage_depots_bilans.portefeuille_id)
);
CREATE POLICY pilotage_depots_bilans_insert_member ON public.pilotage_depots_bilans
FOR INSERT TO authenticated WITH CHECK (
  created_by=auth.uid() AND updated_by=auth.uid()
  AND EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans.portefeuille_id)
  AND EXISTS (SELECT 1 FROM public.clients c
    WHERE c.id::text=pilotage_depots_bilans.client_id
      AND c.portefeuille_id::text=pilotage_depots_bilans.portefeuille_id)
);
CREATE POLICY pilotage_depots_bilans_update_member ON public.pilotage_depots_bilans
FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans.portefeuille_id)
) WITH CHECK (
  updated_by=auth.uid()
  AND EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans.portefeuille_id)
  AND EXISTS (SELECT 1 FROM public.clients c
    WHERE c.id::text=pilotage_depots_bilans.client_id
      AND c.portefeuille_id::text=pilotage_depots_bilans.portefeuille_id)
);
CREATE POLICY pilotage_depots_bilans_delete_member ON public.pilotage_depots_bilans
FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans.portefeuille_id)
);

CREATE POLICY pilotage_depots_bilans_exercices_select ON public.pilotage_depots_bilans_exercices
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id)
  AND EXISTS (SELECT 1 FROM public.pilotage_depots_bilans b
    JOIN public.clients c ON c.id::text=b.client_id
    WHERE b.id=pilotage_depots_bilans_exercices.dossier_id
      AND c.portefeuille_id::text=pilotage_depots_bilans_exercices.portefeuille_id)
);
CREATE POLICY pilotage_depots_bilans_exercices_insert_member ON public.pilotage_depots_bilans_exercices
FOR INSERT TO authenticated WITH CHECK (
  created_by=auth.uid() AND updated_by=auth.uid()
  AND EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id)
  AND EXISTS (SELECT 1 FROM public.pilotage_depots_bilans b
    JOIN public.clients c ON c.id::text=b.client_id
    WHERE b.id=pilotage_depots_bilans_exercices.dossier_id
      AND c.portefeuille_id::text=pilotage_depots_bilans_exercices.portefeuille_id)
);
CREATE POLICY pilotage_depots_bilans_exercices_update_member ON public.pilotage_depots_bilans_exercices
FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id)
) WITH CHECK (
  updated_by=auth.uid()
  AND EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id)
  AND EXISTS (SELECT 1 FROM public.pilotage_depots_bilans b
    JOIN public.clients c ON c.id::text=b.client_id
    WHERE b.id=pilotage_depots_bilans_exercices.dossier_id
      AND c.portefeuille_id::text=pilotage_depots_bilans_exercices.portefeuille_id)
);
CREATE POLICY pilotage_depots_bilans_exercices_delete_member ON public.pilotage_depots_bilans_exercices
FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.team t
    WHERE t.auth_user_id=auth.uid() AND lower(coalesce(t.statut,'actif'))='actif'
      AND t.portefeuille_id=pilotage_depots_bilans_exercices.portefeuille_id)
);
