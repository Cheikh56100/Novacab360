-- Novacab Compta — workflow TVA par cellule, aligné sur la grille de référence.
-- Ajoute les états Fait / Contrôlé / Non validé / Validé sans remplacer
-- les statuts historiques utilisés par les autres vues fiscales.

BEGIN;

ALTER TABLE public.tax_declarations
  ADD COLUMN IF NOT EXISTS workflow_status text,
  ADD COLUMN IF NOT EXISTS workflow_commentaire text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tax_declarations_workflow_status_check'
      AND conrelid = 'public.tax_declarations'::regclass
  ) THEN
    ALTER TABLE public.tax_declarations
      ADD CONSTRAINT tax_declarations_workflow_status_check
      CHECK (
        workflow_status IS NULL
        OR workflow_status IN ('FAIT', 'CONTROLE', 'NON_VALIDE', 'OK')
      );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS tax_declarations_workflow_status_idx
  ON public.tax_declarations(workflow_status);

-- Historique : tracer explicitement le changement d'état de la grille TVA.
CREATE OR REPLACE FUNCTION public.novacab_log_tax_declaration_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    VALUES (
      NEW.id, auth.uid(), 'declaration_created',
      jsonb_build_object(
        'type', NEW.type,
        'period_label', NEW.period_label,
        'statut', NEW.statut,
        'workflow_status', NEW.workflow_status
      )
    );
    RETURN NEW;
  END IF;

  IF OLD.workflow_status IS DISTINCT FROM NEW.workflow_status THEN
    INSERT INTO public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    VALUES (
      NEW.id, auth.uid(), 'workflow_status_changed',
      jsonb_build_object(
        'from', OLD.workflow_status,
        'to', NEW.workflow_status,
        'commentaire', NEW.workflow_commentaire
      )
    );
  ELSIF OLD.statut IS DISTINCT FROM NEW.statut THEN
    INSERT INTO public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    VALUES (NEW.id, auth.uid(), 'status_changed', jsonb_build_object('from', OLD.statut, 'to', NEW.statut));
  ELSIF OLD.montant_du IS DISTINCT FROM NEW.montant_du
     OR OLD.montant_paye IS DISTINCT FROM NEW.montant_paye
     OR OLD.date_paiement IS DISTINCT FROM NEW.date_paiement THEN
    INSERT INTO public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    VALUES (
      NEW.id, auth.uid(), 'payment_updated',
      jsonb_build_object('montant_du', NEW.montant_du, 'montant_paye', NEW.montant_paye, 'date_paiement', NEW.date_paiement)
    );
  ELSE
    INSERT INTO public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    VALUES (NEW.id, auth.uid(), 'declaration_updated', jsonb_build_object('type', NEW.type, 'period_label', NEW.period_label));
  END IF;
  RETURN NEW;
END;
$function$;

-- Notifications ciblées :
-- FAIT -> chef de mission ; CONTROLE / NON_VALIDE -> collaborateur responsable.
CREATE OR REPLACE FUNCTION public.novacab_notify_tax_workflow_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_client_data jsonb := '{}'::jsonb;
  v_recipient_team_id text;
  v_recipient_user_id text;
  v_actor_user_id text := auth.uid()::text;
  v_title text;
  v_message text;
  v_dedupe_key text;
BEGIN
  IF NEW.workflow_status IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.workflow_status IS NOT DISTINCT FROM NEW.workflow_status THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(c.data, '{}'::jsonb)
    INTO v_client_data
  FROM public.clients c
  WHERE c.id::text = NEW.client_id::text
    AND c.portefeuille_id::text = NEW.portefeuille_id::text
  LIMIT 1;

  IF NEW.workflow_status = 'FAIT' THEN
    v_recipient_team_id := NULLIF(v_client_data->>'chefMission_id', '');
    v_title := 'TVA prête à contrôler';
    v_message := format('Le dossier %s est prêt à être contrôlé pour %s.', COALESCE(v_client_data->>'nom', NEW.client_id), NEW.period_label);
  ELSIF NEW.workflow_status = 'CONTROLE' THEN
    v_recipient_team_id := COALESCE(NULLIF(NEW.responsable_id, ''), NULLIF(v_client_data->>'collaborateur_id', ''), NULLIF(v_client_data->>'responsable_id', ''));
    v_title := 'Déclaration TVA prête';
    v_message := format('La déclaration %s du dossier %s a été contrôlée et validée. Vous pouvez procéder à la déclaration.', NEW.period_label, COALESCE(v_client_data->>'nom', NEW.client_id));
  ELSIF NEW.workflow_status = 'NON_VALIDE' THEN
    v_recipient_team_id := COALESCE(NULLIF(NEW.responsable_id, ''), NULLIF(v_client_data->>'collaborateur_id', ''), NULLIF(v_client_data->>'responsable_id', ''));
    v_title := 'Corrections TVA à effectuer';
    v_message := format('La déclaration %s du dossier %s n''est pas validée. Corrections demandées : %s', NEW.period_label, COALESCE(v_client_data->>'nom', NEW.client_id), COALESCE(NULLIF(NEW.workflow_commentaire, ''), 'Consultez la remarque dans Novacab.'));
  ELSE
    RETURN NEW;
  END IF;

  IF v_recipient_team_id IS NULL OR NEW.portefeuille_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT t.auth_user_id::text
    INTO v_recipient_user_id
  FROM public.team t
  WHERE t.id::text = v_recipient_team_id
    AND t.portefeuille_id::text = NEW.portefeuille_id::text
    AND COALESCE(t.statut, 'actif') NOT IN ('inactif', 'inactive')
    AND t.auth_user_id IS NOT NULL
  LIMIT 1;

  IF v_recipient_user_id IS NULL OR v_recipient_user_id = v_actor_user_id THEN
    RETURN NEW;
  END IF;

  v_dedupe_key := format(
    'tax-workflow:%s:%s:%s:%s',
    NEW.id,
    NEW.workflow_status,
    v_recipient_user_id,
    COALESCE(NEW.updated_at, now())::text
  );

  INSERT INTO public.notifications (
    portefeuille_id, user_id, client_id, type, title, message, action, dedupe_key
  ) VALUES (
    NEW.portefeuille_id,
    v_recipient_user_id,
    NEW.client_id,
    'tva',
    v_title,
    v_message,
    jsonb_build_object(
      'view', 'tax',
      'clientId', NEW.client_id,
      'declarationId', NEW.id,
      'period', NEW.period_label
    ),
    v_dedupe_key
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS tax_declarations_notify_workflow_trigger ON public.tax_declarations;
CREATE TRIGGER tax_declarations_notify_workflow_trigger
AFTER INSERT OR UPDATE OF workflow_status
ON public.tax_declarations
FOR EACH ROW
EXECUTE FUNCTION public.novacab_notify_tax_workflow_change();

-- Les changements de statut sont visibles en temps réel dans les sessions ouvertes.
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tax_declarations;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END;
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;
