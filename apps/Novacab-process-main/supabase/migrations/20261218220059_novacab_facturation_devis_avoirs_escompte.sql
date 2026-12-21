-- Mentions d'escompte personnalisables et numérotation dédiée aux avoirs.
ALTER TABLE public.pilotage_billing_settings
  ADD COLUMN IF NOT EXISTS discount_note text NOT NULL DEFAULT 'Pas d''escompte pour paiement anticipé, passée la date d''échéance.',
  ADD COLUMN IF NOT EXISTS credit_note_prefix text NOT NULL DEFAULT 'AV-',
  ADD COLUMN IF NOT EXISTS next_credit_note_number bigint NOT NULL DEFAULT 1;

ALTER TABLE public.pilotage_quotes
  ADD COLUMN IF NOT EXISTS discount_note text NOT NULL DEFAULT 'Pas d''escompte pour paiement anticipé, passée la date d''échéance.';

ALTER TABLE public.pilotage_invoices
  ADD COLUMN IF NOT EXISTS discount_note text NOT NULL DEFAULT 'Pas d''escompte pour paiement anticipé, passée la date d''échéance.';

NOTIFY pgrst, 'reload schema';
