-- Facturation Novacab Process : objets propres au module, isolés par portefeuille.
create table if not exists public.pilotage_billing_settings (
  portefeuille_id text primary key,
  numbering_prefix text not null default 'FAC-',
  numbering_pattern text not null default '{prefix}{year}-{number}',
  numbering_year text not null default to_char(current_date, 'YYYY'),
  next_number bigint not null default 1 check (next_number > 0),
  cabinet_details jsonb not null default '{}'::jsonb,
  default_terms text not null default '',
  legal_mentions text not null default '',
  layout jsonb not null default '{"template":"classic-axe","blocks":["cabinet","client","meta","lines","tax","totals","payment","legal","footer"]}'::jsonb,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
create table if not exists public.pilotage_invoices (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  status text not null default 'draft' check (status in ('draft','issued','partially_paid','paid','overdue','cancelled','credited')),
  invoice_number text,
  issue_date date,
  due_date date,
  currency text not null default 'EUR',
  client_snapshot jsonb not null default '{}'::jsonb,
  cabinet_snapshot jsonb not null default '{}'::jsonb,
  lines jsonb not null default '[]'::jsonb,
  totals jsonb not null default '{}'::jsonb,
  payment_terms text not null default '',
  legal_mentions text not null default '',
  layout_snapshot jsonb not null default '{}'::jsonb,
  created_by uuid not null,
  issued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, invoice_number)
);
alter table public.pilotage_billing_settings enable row level security;
alter table public.pilotage_invoices enable row level security;
drop policy if exists pilotage_billing_settings_access on public.pilotage_billing_settings;
create policy pilotage_billing_settings_access on public.pilotage_billing_settings
for all to authenticated
using (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_billing_settings.portefeuille_id)))
with check (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_billing_settings.portefeuille_id)) and (updated_by is null or updated_by=auth.uid()));
drop policy if exists pilotage_invoices_access on public.pilotage_invoices;
create policy pilotage_invoices_access on public.pilotage_invoices
for all to authenticated
using (exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_invoices.portefeuille_id)))
with check (created_by=auth.uid() and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id=pilotage_invoices.portefeuille_id)));
grant select,insert,update on public.pilotage_billing_settings, public.pilotage_invoices to authenticated;
