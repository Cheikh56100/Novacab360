-- Mandats SEPA V1 : stockage privé des données de mandat et cycle de vie.
-- Aucune donnée existante n'est supprimée ou modifiée.
create table if not exists public.ldm_sepa_mandates (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null references public.portefeuilles(id),
  prospect_id uuid not null references public.ldm_prospects(id),
  quote_version_id uuid references public.ldm_prospect_quote_versions(id),
  rum text not null,
  ics text,
  debtor_name text not null,
  debtor_email text,
  iban text,
  bic text,
  mandate_type text not null default 'recurrent' check (mandate_type in ('recurrent','one_off')),
  periodicity text not null default 'Mensuelle' check (periodicity in ('Mensuelle','Trimestrielle','Annuelle','Ponctuelle')),
  amount_ht numeric(12,2) not null default 0 check (amount_ht >= 0),
  currency text not null default 'EUR' check (currency = 'EUR'),
  status text not null default 'to_send' check (status in ('to_send','sent','signed','active','revoked','expired')),
  signed_at timestamptz,
  activated_at timestamptz,
  revoked_at timestamptz,
  next_due_date date,
  notes text,
  completion_required boolean not null default true,
  created_by_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, rum)
);
create index if not exists ldm_sepa_mandates_prospect_idx
  on public.ldm_sepa_mandates (portefeuille_id, prospect_id, created_at desc);
alter table public.ldm_sepa_mandates enable row level security;
grant select, insert, update on public.ldm_sepa_mandates to authenticated;
do $$ begin
  create policy ldm_sepa_mandates_select on public.ldm_sepa_mandates for select to authenticated
    using (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille());
exception when duplicate_object then null; end $$;
do $$ begin
  create policy ldm_sepa_mandates_insert on public.ldm_sepa_mandates for insert to authenticated
    with check ((public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille()) and exists (
      select 1 from public.ldm_prospects p where p.id = prospect_id and p.portefeuille_id = ldm_sepa_mandates.portefeuille_id
    ));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy ldm_sepa_mandates_update on public.ldm_sepa_mandates for update to authenticated
    using (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille())
    with check (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille());
exception when duplicate_object then null; end $$;
