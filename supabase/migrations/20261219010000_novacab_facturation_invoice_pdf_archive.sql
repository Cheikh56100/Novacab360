alter table public.pilotage_invoices
  add column if not exists pdf_storage_path text,
  add column if not exists pdf_archived_at timestamptz,
  add column if not exists pdf_sha256 text;

comment on column public.pilotage_invoices.pdf_storage_path is
  'Chemin du PDF définitif archivé dans pilotage-client-documents; fichier conservé comme pièce source.';
comment on column public.pilotage_invoices.pdf_archived_at is
  'Date de l’archivage du PDF définitif.';
comment on column public.pilotage_invoices.pdf_sha256 is
  'Empreinte SHA-256 du PDF archivé pour contrôle d’intégrité.';
