-- Conservation des données détaillées EBICS reprises depuis Novacab.
alter table public.pilotage_procedures
  add column if not exists ebics_source_data jsonb not null default '{}'::jsonb,
  add column if not exists ebics_bank_added_at date,
  add column if not exists ebics_bank_removed_at date;
comment on column public.pilotage_procedures.ebics_source_data is 'Copie des comptes, procédures et métadonnées EBICS historiques transférés depuis Novacab.';
