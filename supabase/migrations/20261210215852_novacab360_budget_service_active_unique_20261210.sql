-- NOVACAB 360 — source reconstituée depuis le schéma live contrôlé le 11/12/2026.
-- La migration de version 20261210215852 existe déjà dans l'historique distant.
-- Effet vérifié : un seul enregistrement ouvert par portefeuille/dossier/prestation.
-- Cette source restaure la traçabilité Git de l'index réellement présent.
-- Précondition : le modèle Lot 5 (tables et colonnes) doit déjà exister.

CREATE UNIQUE INDEX IF NOT EXISTS process_client_budget_services_one_active_per_service
  ON public.process_client_budget_services (portefeuille_id, client_id, service_code)
  WHERE effective_to IS NULL;

COMMENT ON INDEX public.process_client_budget_services_one_active_per_service IS
  'NOVACAB 360: garantit une seule version active par prestation, portefeuille et dossier.';
