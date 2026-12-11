-- Pré-requis embarqués : rendent cette migration robuste si la migration core
-- de facturation n'a pas encore été appliquée manuellement. IF NOT EXISTS
-- préserve intégralement les tables et données déjà présentes.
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

-- Extension commerciale multi-sociétés : identité, devis et émission traçable.
-- Toutes les données sont rattachées au portefeuille (unité société déjà utilisée par Novacab).
create table if not exists public.pilotage_company_identity (
  portefeuille_id text primary key,
  logo_path text,
  logo_url text,
  legal_name text not null default '',
  trade_name text not null default '',
  address text not null default '',
  postal_code text not null default '',
  city text not null default '',
  phone text not null default '',
  email text not null default '',
  website text not null default '',
  siren text not null default '',
  siret text not null default '',
  vat_number text not null default '',
  iban text not null default '',
  bic text not null default '',
  primary_color text not null default '#77BDE8',
  secondary_color text not null default '#173B63',
  updated_by uuid,
  updated_at timestamptz not null default now()
);

alter table public.pilotage_billing_settings
  add column if not exists quote_prefix text not null default 'DEV-',
  add column if not exists next_quote_number bigint not null default 1,
  add column if not exists next_invoice_number bigint not null default 1,
  add column if not exists default_terms text not null default 'Paiement à 30 jours.';

alter table public.pilotage_invoices drop constraint if exists pilotage_invoices_status_check;
alter table public.pilotage_invoices add constraint pilotage_invoices_status_check
  check (status in ('draft','issued','sent','partially_paid','paid','overdue','cancelled','credited'));
update public.pilotage_billing_settings
set next_invoice_number=greatest(next_invoice_number,next_number);

alter table public.pilotage_invoices
  add column if not exists company_snapshot jsonb not null default '{}'::jsonb,
  add column if not exists notes text not null default '',
  add column if not exists source_quote_id uuid,
  add column if not exists paid_amount numeric(14,2) not null default 0,
  add column if not exists status_changed_at timestamptz not null default now();

create table if not exists public.pilotage_quotes (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  quote_number text,
  status text not null default 'draft' check (status in ('draft','issued','sent','accepted','rejected','expired','cancelled')),
  issue_date date,
  valid_until date,
  client_snapshot jsonb not null default '{}'::jsonb,
  company_snapshot jsonb not null default '{}'::jsonb,
  lines jsonb not null default '[]'::jsonb,
  totals jsonb not null default '{}'::jsonb,
  payment_terms text not null default '',
  notes text not null default '',
  legal_mentions text not null default '',
  created_by uuid not null,
  issued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(portefeuille_id,quote_number)
);

alter table public.pilotage_company_identity enable row level security;
alter table public.pilotage_quotes enable row level security;

drop policy if exists pilotage_company_identity_access on public.pilotage_company_identity;
create policy pilotage_company_identity_access on public.pilotage_company_identity
for all to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_company_identity.portefeuille_id))
with check (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_company_identity.portefeuille_id)
  and (updated_by is null or updated_by=auth.uid()));

drop policy if exists pilotage_quotes_access on public.pilotage_quotes;
drop policy if exists pilotage_quotes_read on public.pilotage_quotes;
drop policy if exists pilotage_quotes_insert on public.pilotage_quotes;
drop policy if exists pilotage_quotes_update on public.pilotage_quotes;
create policy pilotage_quotes_read on public.pilotage_quotes for select to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_quotes.portefeuille_id));
create policy pilotage_quotes_insert on public.pilotage_quotes for insert to authenticated
with check (created_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_quotes.portefeuille_id));
create policy pilotage_quotes_update on public.pilotage_quotes for update to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_quotes.portefeuille_id))
with check (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_quotes.portefeuille_id));

-- Renforce également les anciennes politiques de facturation : un super-admin connecté
-- n'obtient pas, par cette seule qualité, accès à l'identité d'un autre portefeuille.
drop policy if exists pilotage_billing_settings_access on public.pilotage_billing_settings;
create policy pilotage_billing_settings_access on public.pilotage_billing_settings
for all to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_billing_settings.portefeuille_id))
with check (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_billing_settings.portefeuille_id)
  and (updated_by is null or updated_by=auth.uid()));

drop policy if exists pilotage_invoices_access on public.pilotage_invoices;
drop policy if exists pilotage_invoices_read on public.pilotage_invoices;
drop policy if exists pilotage_invoices_insert on public.pilotage_invoices;
drop policy if exists pilotage_invoices_update on public.pilotage_invoices;
create policy pilotage_invoices_read on public.pilotage_invoices for select to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_invoices.portefeuille_id));
create policy pilotage_invoices_insert on public.pilotage_invoices for insert to authenticated
with check (created_by=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_invoices.portefeuille_id));
create policy pilotage_invoices_update on public.pilotage_invoices for update to authenticated
using (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_invoices.portefeuille_id))
with check (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
  and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_invoices.portefeuille_id));

grant select,insert,update on public.pilotage_company_identity, public.pilotage_quotes,
  public.pilotage_billing_settings, public.pilotage_invoices to authenticated;

-- Bucket privé : le chemin commence obligatoirement par le portefeuille autorisé.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pilotage-company-logos','pilotage-company-logos',false,2097152,
  array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict(id) do update set public=false,file_size_limit=2097152,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists pilotage_logo_read on storage.objects;
create policy pilotage_logo_read on storage.objects for select to authenticated
using (bucket_id='pilotage-company-logos' and exists(select 1 from public.team t
  where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and t.portefeuille_id= (storage.foldername(name))[1]));
drop policy if exists pilotage_logo_insert on storage.objects;
create policy pilotage_logo_insert on storage.objects for insert to authenticated
with check (bucket_id='pilotage-company-logos' and exists(select 1 from public.team t
  where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and t.portefeuille_id=(storage.foldername(name))[1]));
drop policy if exists pilotage_logo_update on storage.objects;
create policy pilotage_logo_update on storage.objects for update to authenticated
using (bucket_id='pilotage-company-logos' and exists(select 1 from public.team t
  where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and t.portefeuille_id=(storage.foldername(name))[1]))
with check (bucket_id='pilotage-company-logos' and exists(select 1 from public.team t
  where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and t.portefeuille_id=(storage.foldername(name))[1]));
drop policy if exists pilotage_logo_delete on storage.objects;
create policy pilotage_logo_delete on storage.objects for delete to authenticated
using (bucket_id='pilotage-company-logos' and exists(select 1 from public.team t
  where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and t.portefeuille_id=(storage.foldername(name))[1]));

-- Numérotation transactionnelle : numéros attribués au premier passage en statut émis.
create or replace function public.pilotage_assign_commercial_number()
returns trigger language plpgsql security definer set search_path=public as $$
declare s public.pilotage_billing_settings%rowtype;
begin
 if new.status in ('issued','sent','accepted') then
   if tg_table_name='pilotage_quotes' and new.quote_number is null
      or tg_table_name='pilotage_invoices' and new.invoice_number is null then
     insert into public.pilotage_billing_settings(portefeuille_id)
     values(new.portefeuille_id) on conflict(portefeuille_id) do nothing;
     select * into s from public.pilotage_billing_settings
     where portefeuille_id=new.portefeuille_id for update;
     if tg_table_name='pilotage_quotes' then
       new.quote_number := coalesce(s.quote_prefix,'DEV-') || extract(year from coalesce(new.issue_date,current_date))::text || '-' || lpad(s.next_quote_number::text,4,'0');
       update public.pilotage_billing_settings set next_quote_number=next_quote_number+1 where portefeuille_id=new.portefeuille_id;
     else
       new.invoice_number := coalesce(s.numbering_prefix,'FAC-') || extract(year from coalesce(new.issue_date,current_date))::text || '-' || lpad(s.next_invoice_number::text,4,'0');
       update public.pilotage_billing_settings set next_invoice_number=next_invoice_number+1 where portefeuille_id=new.portefeuille_id;
     end if;
   end if;
   new.issued_at := coalesce(new.issued_at,now());
 end if;
 new.updated_at := now();
 return new;
end $$;

drop trigger if exists pilotage_quote_numbering on public.pilotage_quotes;
create trigger pilotage_quote_numbering before insert or update on public.pilotage_quotes
for each row execute function public.pilotage_assign_commercial_number();
drop trigger if exists pilotage_invoice_numbering on public.pilotage_invoices;
create trigger pilotage_invoice_numbering before insert or update on public.pilotage_invoices
for each row execute function public.pilotage_assign_commercial_number();

-- Verrouille les données commerciales et l'identité d'origine après émission.
create or replace function public.pilotage_guard_issued_document()
returns trigger language plpgsql as $$
begin
 if old.status in ('issued','sent','accepted','partially_paid','paid','overdue','cancelled','credited')
 and (to_jsonb(new)-'status'-'status_changed_at'-'updated_at'-'paid_amount')
     is distinct from
     (to_jsonb(old)-'status'-'status_changed_at'-'updated_at'-'paid_amount') then
   raise exception 'Un document émis est immuable. Établissez un avoir ou un document correctif.';
 end if;
 if new.status is distinct from old.status then new.status_changed_at:=now(); end if;
 return new;
end $$;
drop trigger if exists pilotage_invoice_immutable on public.pilotage_invoices;
create trigger pilotage_invoice_immutable before update on public.pilotage_invoices
for each row execute function public.pilotage_guard_issued_document();
drop trigger if exists pilotage_quote_immutable on public.pilotage_quotes;
create trigger pilotage_quote_immutable before update on public.pilotage_quotes
for each row execute function public.pilotage_guard_issued_document();
