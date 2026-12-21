-- NOVACAB Facturation : comptes bancaires et caisses par portefeuille.
-- Les règlements conservent une référence au compte destinataire choisi.

create table if not exists public.pilotage_collection_accounts (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  label text not null check (length(btrim(label)) between 2 and 120),
  account_type text not null default 'bank' check (account_type in ('bank','cash')),
  active boolean not null default true,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (portefeuille_id, label)
);

alter table public.pilotage_receipts
  add column if not exists bank_account_id uuid;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='pilotage_receipts_bank_account_fk') then
    alter table public.pilotage_receipts
      add constraint pilotage_receipts_bank_account_fk
      foreign key (bank_account_id) references public.pilotage_collection_accounts(id) on delete restrict;
  end if;
end $$;

alter table public.pilotage_collection_accounts enable row level security;
drop policy if exists pilotage_collection_accounts_portfolio_access on public.pilotage_collection_accounts;
create policy pilotage_collection_accounts_portfolio_access
on public.pilotage_collection_accounts for all to authenticated
using (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid()
  and coalesce(tm.statut,'actif')='actif'
  and (tm.role='super_admin' or tm.portefeuille_id=pilotage_collection_accounts.portefeuille_id)))
with check (exists (select 1 from public.team tm where tm.auth_user_id=auth.uid()
  and coalesce(tm.statut,'actif')='actif'
  and (tm.role='super_admin' or tm.portefeuille_id=pilotage_collection_accounts.portefeuille_id)));
grant select, insert, update, delete on public.pilotage_collection_accounts to authenticated;

create or replace function public.pilotage_register_receipt_with_account(
  p_portefeuille_id text,
  p_client_id text,
  p_invoice_id uuid,
  p_receipt_date date,
  p_amount numeric,
  p_payment_method text default 'transfer',
  p_bank_reference text default '',
  p_payer_label text default '',
  p_note text default '',
  p_bank_account_id uuid default null
) returns uuid
language plpgsql set search_path = public as $$
declare
  v_receipt_id uuid;
  v_account public.pilotage_collection_accounts%rowtype;
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  if not exists(select 1 from public.team tm where tm.auth_user_id=v_user
    and coalesce(tm.statut,'actif')='actif'
    and (tm.role='super_admin' or tm.portefeuille_id=p_portefeuille_id)) then
    raise exception 'Accès refusé au portefeuille.';
  end if;
  if p_payment_method in ('transfer','direct_debit','card','cheque','cash') then
    if p_bank_account_id is null then raise exception 'Sélectionnez le compte bancaire ou la caisse destinataire.'; end if;
    select * into v_account from public.pilotage_collection_accounts
      where id=p_bank_account_id and portefeuille_id=p_portefeuille_id and active=true;
    if not found then raise exception 'Compte destinataire introuvable ou inactif.'; end if;
    if p_payment_method='cash' and v_account.account_type<>'cash' then
      raise exception 'Pour un règlement en espèces, sélectionnez une caisse.';
    elsif p_payment_method in ('transfer','direct_debit','card','cheque') and v_account.account_type<>'bank' then
      raise exception 'Pour un virement ou prélèvement, sélectionnez un compte bancaire.';
    end if;
  elsif p_bank_account_id is not null then
    select * into v_account from public.pilotage_collection_accounts
      where id=p_bank_account_id and portefeuille_id=p_portefeuille_id and active=true;
    if not found then raise exception 'Compte destinataire introuvable ou inactif.'; end if;
  end if;

  v_receipt_id := public.pilotage_register_receipt(
    p_portefeuille_id,p_client_id,p_invoice_id,p_receipt_date,p_amount,
    p_payment_method,p_bank_reference,p_payer_label,p_note
  );
  update public.pilotage_receipts set bank_account_id=p_bank_account_id
    where id=v_receipt_id and portefeuille_id=p_portefeuille_id;
  return v_receipt_id;
end;
$$;

revoke all on function public.pilotage_register_receipt_with_account(text,text,uuid,date,numeric,text,text,text,text,uuid) from public;
grant execute on function public.pilotage_register_receipt_with_account(text,text,uuid,date,numeric,text,text,text,text,uuid) to authenticated;
