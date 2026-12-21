-- Les avoirs utilisent une séquence et un préfixe indépendants des factures.
-- Leur statut « credited » permet de les exclure du suivi des créances clients.
CREATE OR REPLACE FUNCTION public.pilotage_assign_commercial_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  s public.pilotage_billing_settings%rowtype;
  is_credit_note boolean;
BEGIN
  is_credit_note := tg_table_name='pilotage_invoices' AND coalesce(new.source_metadata->>'document_type','')='credit_note';
  IF new.status IN ('issued','sent','accepted','credited') THEN
    IF (tg_table_name='pilotage_quotes' AND new.quote_number IS NULL)
       OR (tg_table_name='pilotage_invoices' AND new.invoice_number IS NULL) THEN
      INSERT INTO public.pilotage_billing_settings(portefeuille_id)
      VALUES(new.portefeuille_id) ON CONFLICT(portefeuille_id) DO NOTHING;
      SELECT * INTO s FROM public.pilotage_billing_settings
      WHERE portefeuille_id=new.portefeuille_id FOR UPDATE;
      IF tg_table_name='pilotage_quotes' THEN
        new.quote_number := coalesce(s.quote_prefix,'DEV-') || extract(year from coalesce(new.issue_date,current_date))::text || '-' || lpad(s.next_quote_number::text,4,'0');
        UPDATE public.pilotage_billing_settings SET next_quote_number=next_quote_number+1 WHERE portefeuille_id=new.portefeuille_id;
      ELSIF is_credit_note THEN
        new.invoice_number := coalesce(s.credit_note_prefix,'AV-') || extract(year from coalesce(new.issue_date,current_date))::text || '-' || lpad(s.next_credit_note_number::text,4,'0');
        UPDATE public.pilotage_billing_settings SET next_credit_note_number=next_credit_note_number+1 WHERE portefeuille_id=new.portefeuille_id;
      ELSE
        new.invoice_number := coalesce(s.numbering_prefix,'FAC-') || extract(year from coalesce(new.issue_date,current_date))::text || '-' || lpad(s.next_invoice_number::text,4,'0');
        UPDATE public.pilotage_billing_settings SET next_invoice_number=next_invoice_number+1 WHERE portefeuille_id=new.portefeuille_id;
      END IF;
    END IF;
    new.issued_at := coalesce(new.issued_at,now());
  END IF;
  new.updated_at := now();
  RETURN new;
END $$;

NOTIFY pgrst, 'reload schema';
