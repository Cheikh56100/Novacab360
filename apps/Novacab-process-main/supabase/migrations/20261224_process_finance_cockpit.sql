-- NOVACAB PROCESS 0.6.71 — Cockpit financier (charges et abonnements du cabinet)
-- Nouvelle table uniquement : aucune donnée comptable ou de facturation existante n'est modifiée.
-- Accès : mêmes profils que le centre Administration & Direction (public.process_is_admin, migration 20261116).

create table if not exists public.process_finance_expenses (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  kind text not null default 'charge' check (kind in ('charge','abonnement')),
  category text not null default 'autre' check (category in (
    'salaires','loyers','logiciels','telephonie','materiel','prestataires','bancaire','ebics','box','autre')),
  label text not null check (length(btrim(label)) > 0),
  supplier text not null default '',
  amount_ht numeric(12,2) not null check (amount_ht >= 0),
  recurrence text not null default 'mensuelle' check (recurrence in ('mensuelle','trimestrielle','annuelle','ponctuelle')),
  start_date date not null default current_date,
  end_date date null,
  renewal_date date null,
  client_id text null,
  status text not null default 'actif' check (status in ('actif','a_resilier','resilie')),
  cancellation_date date null,
  notes text not null default '',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint process_finance_expenses_dates check (end_date is null or end_date >= start_date)
);
create index if not exists process_finance_expenses_cabinet_idx on public.process_finance_expenses(portefeuille_id, status, start_date desc);
create index if not exists process_finance_expenses_client_idx on public.process_finance_expenses(portefeuille_id, client_id) where client_id is not null;

alter table public.process_finance_expenses enable row level security;

drop policy if exists process_finance_expenses_select on public.process_finance_expenses;
create policy process_finance_expenses_select on public.process_finance_expenses for select to authenticated
using (public.process_is_admin(portefeuille_id));

drop policy if exists process_finance_expenses_insert on public.process_finance_expenses;
create policy process_finance_expenses_insert on public.process_finance_expenses for insert to authenticated
with check (created_by = auth.uid() and public.process_is_admin(portefeuille_id));

drop policy if exists process_finance_expenses_update on public.process_finance_expenses;
create policy process_finance_expenses_update on public.process_finance_expenses for update to authenticated
using (public.process_is_admin(portefeuille_id))
with check (public.process_is_admin(portefeuille_id));

drop policy if exists process_finance_expenses_delete on public.process_finance_expenses;
create policy process_finance_expenses_delete on public.process_finance_expenses for delete to authenticated
using (public.process_is_admin(portefeuille_id));

revoke all on public.process_finance_expenses from anon;
grant select, insert, update, delete on public.process_finance_expenses to authenticated;
