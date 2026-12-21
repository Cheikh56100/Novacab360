-- Correctif 0.8.121 : éviter de lire NEW.quote_number sur pilotage_invoices
-- (et NEW.invoice_number sur pilotage_quotes), car ces champs n'existent pas
-- sur l'autre table et provoquaient 42703 pour chaque facture importée.
CREATE OR REPLACE FUNCTION public.pilotage_assign_commercial_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  s public.pilotage_billing_settings%rowtype;
  is_credit_note boolean := false;
BEGIN
  IF TG_TABLE_NAME = 'pilotage_invoices' THEN
    is_credit_note := coalesce(NEW.source_metadata->>'document_type', '') = 'credit_note';
    IF NEW.status IN ('issued','sent','accepted','credited') AND NEW.invoice_number IS NULL THEN
      INSERT INTO public.pilotage_billing_settings(portefeuille_id) VALUES (NEW.portefeuille_id)
      ON CONFLICT (portefeuille_id) DO NOTHING;
      SELECT * INTO s FROM public.pilotage_billing_settings WHERE portefeuille_id = NEW.portefeuille_id FOR UPDATE;
      IF is_credit_note THEN
        NEW.invoice_number := coalesce(s.credit_note_prefix, 'AV-') || extract(year from coalesce(NEW.issue_date, current_date))::text || '-' || lpad(s.next_credit_note_number::text, 4, '0');
        UPDATE public.pilotage_billing_settings SET next_credit_note_number = next_credit_note_number + 1 WHERE portefeuille_id = NEW.portefeuille_id;
      ELSE
        NEW.invoice_number := coalesce(s.numbering_prefix, 'FAC-') || extract(year from coalesce(NEW.issue_date, current_date))::text || '-' || lpad(s.next_invoice_number::text, 4, '0');
        UPDATE public.pilotage_billing_settings SET next_invoice_number = next_invoice_number + 1 WHERE portefeuille_id = NEW.portefeuille_id;
      END IF;
    END IF;
    IF NEW.status IN ('issued','sent','accepted','credited') THEN NEW.issued_at := coalesce(NEW.issued_at, now()); END IF;
  ELSIF TG_TABLE_NAME = 'pilotage_quotes' THEN
    IF NEW.status IN ('issued','sent','accepted') AND NEW.quote_number IS NULL THEN
      INSERT INTO public.pilotage_billing_settings(portefeuille_id) VALUES (NEW.portefeuille_id)
      ON CONFLICT (portefeuille_id) DO NOTHING;
      SELECT * INTO s FROM public.pilotage_billing_settings WHERE portefeuille_id = NEW.portefeuille_id FOR UPDATE;
      NEW.quote_number := coalesce(s.quote_prefix, 'DEV-') || extract(year from coalesce(NEW.issue_date, current_date))::text || '-' || lpad(s.next_quote_number::text, 4, '0');
      UPDATE public.pilotage_billing_settings SET next_quote_number = next_quote_number + 1 WHERE portefeuille_id = NEW.portefeuille_id;
    END IF;
    IF NEW.status IN ('issued','sent','accepted') THEN NEW.issued_at := coalesce(NEW.issued_at, now()); END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;
NOTIFY pgrst, 'reload schema';
