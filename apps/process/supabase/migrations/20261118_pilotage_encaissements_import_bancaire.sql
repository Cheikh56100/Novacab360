-- Novacab Process - Encaissements et import de relevés bancaires
-- Tables dédiées au module. Ne modifie aucune table partagée existante.
-- À exécuter après 20261117_pilotage_facturation_core.sql.

create table if not exists public.pilotage_collection_settings (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  payment_method text not null default 'transfer'
    check (payment_method in ('transfer','direct_debit','card','cheque','cash','other')),
  usual_day smallint check (usual_day between 1 and 31),
  payment_term_days integer check (payment_term_days between 0 and 365),
  frequency text not null default 'monthly'
    check (frequency in ('monthly','quarterly','annual','one_off')),
  reference text not null default '',
  notes text not null default '',
  active boolean not null default true,
  created_by uuid not null default auth.uid(),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, client_id)
);

create table if not exists public.pilotage_collection_forecasts (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  invoice_id uuid references public.pilotage_invoices(id) on delete restrict,
  forecast_month date not null,
  expected_date date not null,
  expected_amount numeric(14,2) not null check (expected_amount >= 0),
  payment_method text,
  status text not null default 'planned'
    check (status in ('planned','received','partially_received','delayed','cancelled')),
  note text not null default '',
  created_by uuid not null default auth.uid(),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists pilotage_collection_forecast_invoice_unique
  on public.pilotage_collection_forecasts(portefeuille_id, invoice_id)
  where invoice_id is not null;

create table if not exists public.pilotage_receipts (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  receipt_date date not null,
  amount numeric(14,2) not null check (amount > 0),
  payment_method text not null default 'transfer'
    check (payment_method in ('transfer','direct_debit','card','cheque','cash','other')),
  bank_reference text not null default '',
  payer_label text not null default '',
  note text not null default '',
  source text not null default 'manual'
    check (source in ('manual','bank_import')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.pilotage_receipt_allocations (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  receipt_id uuid not null references public.pilotage_receipts(id) on delete restrict,
  invoice_id uuid not null references public.pilotage_invoices(id) on delete restrict,
  allocated_amount numeric(14,2) not null check (allocated_amount > 0),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (receipt_id, invoice_id)
);

create table if not exists public.pilotage_bank_imports (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  file_name text not null,
  file_format text not null check (file_format in ('csv','xlsx')),
  account_label text not null default '',
  period_start date,
  period_end date,
  row_count integer not null default 0,
  imported_count integer not null default 0,
  duplicate_count integer not null default 0,
  status text not null default 'imported'
    check (status in ('imported','reviewing','reconciled','cancelled')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.pilotage_bank_transactions (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  import_id uuid not null references public.pilotage_bank_imports(id) on delete restrict,
  transaction_date date not null,
  value_date date,
  amount numeric(14,2) not null,
  currency text not null default 'EUR',
  description text not null default '',
  bank_reference text not null default '',
  counterparty text not null default '',
  deduplication_key text not null,
  status text not null default 'unmatched'
    check (status in ('unmatched','suggested','matched','ignored')),
  created_at timestamptz not null default now(),
  unique (portefeuille_id, deduplication_key)
);

create table if not exists public.pilotage_bank_matches (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  bank_transaction_id uuid not null references public.pilotage_bank_transactions(id) on delete restrict,
  receipt_id uuid references public.pilotage_receipts(id) on delete restrict,
  invoice_id uuid references public.pilotage_invoices(id) on delete restrict,
  match_type text not null default 'manual'
    check (match_type in ('automatic','manual')),
  confidence numeric(5,2) check (confidence between 0 and 100),
  status text not null default 'suggested'
    check (status in ('suggested','confirmed','rejected')),
  created_by uuid not null default auth.uid(),
  confirmed_by uuid,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create index if not exists pilotage_collection_forecasts_due_idx
  on public.pilotage_collection_forecasts(portefeuille_id, expected_date, status);
create index if not exists pilotage_receipts_client_date_idx
  on public.pilotage_receipts(portefeuille_id, client_id, receipt_date desc);
create index if not exists pilotage_bank_transactions_status_idx
  on public.pilotage_bank_transactions(portefeuille_id, status, transaction_date);

alter table public.pilotage_collection_settings enable row level security;
alter table public.pilotage_collection_forecasts enable row level security;
alter table public.pilotage_receipts enable row level security;
alter table public.pilotage_receipt_allocations enable row level security;
alter table public.pilotage_bank_imports enable row level security;
alter table public.pilotage_bank_transactions enable row level security;
alter table public.pilotage_bank_matches enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'pilotage_collection_settings','pilotage_collection_forecasts',
    'pilotage_receipts','pilotage_receipt_allocations','pilotage_bank_imports',
    'pilotage_bank_transactions','pilotage_bank_matches'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_portfolio_access', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using ' ||
      '(exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() ' ||
      'and coalesce(tm.statut,''actif'')=''actif'' ' ||
      'and (tm.role=''super_admin'' or tm.portefeuille_id=%I.portefeuille_id))) ' ||
      'with check (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid() ' ||
      'and coalesce(tm.statut,''actif'')=''actif'' ' ||
      'and (tm.role=''super_admin'' or tm.portefeuille_id=%I.portefeuille_id)))',
      t || '_portfolio_access', t, t, t
    );
  end loop;
end $$;

grant select, insert, update, delete on
  public.pilotage_collection_settings,
  public.pilotage_collection_forecasts,
  public.pilotage_receipts,
  public.pilotage_receipt_allocations,
  public.pilotage_bank_imports,
  public.pilotage_bank_transactions,
  public.pilotage_bank_matches
to authenticated;
