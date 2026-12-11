-- Novacab Process v0.5 — Prospects et offres commerciales
-- À appliquer après 20261105_pilotage_ldm.sql et 20261106_pilotage_ldm_admin.sql.
-- Cette migration ne crée/modifie aucun client Novacab : la conversion reste volontaire après signature.
create table if not exists public.ldm_prospects (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  company_name text not null,
  contact_name text,
  email text,
  phone text,
  activity text,
  legal_form text,
  revenue_band text,
  sales_volume text,
  purchase_volume text,
  bank_pages text,
  cash_volume text,
  workforce text,
  tax_regime text,
  vat_regime text,
  fiscal_year_start text,
  fiscal_year_end text,
  mission_start date,
  answers jsonb not null default '{}'::jsonb,
  selections jsonb not null default '[]'::jsonb,
  pricing_options jsonb not null default '{"coefficient":1,"coefficientNote":""}'::jsonb,
  quote_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'prospect' check (status in ('prospect','offer_draft','offer_sent','accepted','rejected','signed')),
  notes text,
  converted_client_id text,
  created_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ldm_prospects_portefeuille_status_idx on public.ldm_prospects(portefeuille_id,status);
create index if not exists ldm_prospects_updated_idx on public.ldm_prospects(portefeuille_id,updated_at desc);
alter table public.ldm_prospects enable row level security;
drop policy if exists ldm_prospects_read on public.ldm_prospects;
create policy ldm_prospects_read on public.ldm_prospects for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());
drop policy if exists ldm_prospects_insert on public.ldm_prospects;
create policy ldm_prospects_insert on public.ldm_prospects for insert to authenticated
  with check (portefeuille_id = public.pilotage_my_portefeuille() and created_by_user_id = auth.uid());
drop policy if exists ldm_prospects_update on public.ldm_prospects;
create policy ldm_prospects_update on public.ldm_prospects for update to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille())
  with check (portefeuille_id = public.pilotage_my_portefeuille());
