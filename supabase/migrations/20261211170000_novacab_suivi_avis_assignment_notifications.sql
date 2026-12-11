-- NOVACAB 360 — Suivi Avis : notifications d'affectation et synchronisation Realtime.
-- Les avis et enregistrements fiscaux détaillés ne sont jamais publiés.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'novacab_tax_notice_work_items'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.novacab_tax_notice_work_items;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.novacab_notify_tax_notice_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
BEGIN
  IF NEW.assigned_to IS NOT NULL
     AND NEW.assigned_to IS DISTINCT FROM NEW.updated_by
     AND (
       TG_OP = 'INSERT'
       OR OLD.assigned_to IS DISTINCT FROM NEW.assigned_to
     ) THEN
    INSERT INTO public.process_admin_notifications(
      portefeuille_id, user_id, request_id, event_type, title, message
    )
    VALUES (
      NEW.portefeuille_id,
      NEW.assigned_to,
      NULL,
      'tax_notice.action_assigned',
      'Nouvelle action Suivi Avis affectée',
      NEW.title || ' · SIREN ' || NEW.siren
        || CASE WHEN NEW.due_date IS NOT NULL THEN ' · Échéance ' || NEW.due_date::text ELSE '' END
    );
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.novacab_notify_tax_notice_assignment() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_novacab_tax_notice_assignment_notification ON public.novacab_tax_notice_work_items;
CREATE TRIGGER trg_novacab_tax_notice_assignment_notification
AFTER INSERT OR UPDATE ON public.novacab_tax_notice_work_items
FOR EACH ROW EXECUTE FUNCTION public.novacab_notify_tax_notice_assignment();

COMMENT ON FUNCTION public.novacab_notify_tax_notice_assignment() IS
'Crée une notification personnelle dans process_admin_notifications lorsqu’une action Suivi Avis est affectée ou réaffectée à un autre collaborateur. Aucun contenu fiscal détaillé n’est transmis.';
