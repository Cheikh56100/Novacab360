-- NOVACAB Facturation : intégrité des relations inter-tables par portefeuille.
-- Les politiques RLS contrôlent l'accès aux lignes, mais ne garantissent pas
-- qu'une FK pointe vers un parent du même portefeuille. Cette migration ajoute
-- des contrôles de cohérence sans modifier ni supprimer les données existantes.

create or replace function public.pilotage_assert_collection_portfolio_links()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_parent_portfolio text;
  v_parent_client text;
  v_receipt_client text;
begin
  if tg_table_name = 'pilotage_collection_forecasts' then
    if new.invoice_id is not null then
      select portefeuille_id, client_id
        into v_parent_portfolio, v_parent_client
        from public.pilotage_invoices where id = new.invoice_id;
      if not found or v_parent_portfolio is distinct from new.portefeuille_id
         or v_parent_client is distinct from new.client_id then
        raise exception 'La facture prévisionnelle doit appartenir au même client et portefeuille.';
      end if;
    end if;

  elsif tg_table_name = 'pilotage_receipt_allocations' then
    select portefeuille_id, client_id
      into v_parent_portfolio, v_parent_client
      from public.pilotage_receipts where id = new.receipt_id;
    if not found or v_parent_portfolio is distinct from new.portefeuille_id then
      raise exception 'Le règlement affecté doit appartenir au même portefeuille.';
    end if;
    select portefeuille_id, client_id
      into v_parent_portfolio, v_parent_client
      from public.pilotage_invoices where id = new.invoice_id;
    if not found or v_parent_portfolio is distinct from new.portefeuille_id
       or v_parent_client is distinct from (
         select client_id from public.pilotage_receipts where id = new.receipt_id
       ) then
      raise exception 'La facture affectée doit appartenir au même client et portefeuille que le règlement.';
    end if;

  elsif tg_table_name = 'pilotage_bank_transactions' then
    select portefeuille_id into v_parent_portfolio
      from public.pilotage_bank_imports where id = new.import_id;
    if not found or v_parent_portfolio is distinct from new.portefeuille_id then
      raise exception 'Le mouvement bancaire doit appartenir au même portefeuille que son import.';
    end if;

  elsif tg_table_name = 'pilotage_bank_matches' then
    select portefeuille_id into v_parent_portfolio
      from public.pilotage_bank_transactions where id = new.bank_transaction_id;
    if not found or v_parent_portfolio is distinct from new.portefeuille_id then
      raise exception 'Le mouvement rapproché doit appartenir au même portefeuille.';
    end if;
    if new.receipt_id is not null then
      select portefeuille_id into v_parent_portfolio
        from public.pilotage_receipts where id = new.receipt_id;
      if not found or v_parent_portfolio is distinct from new.portefeuille_id then
        raise exception 'Le règlement rapproché doit appartenir au même portefeuille.';
      end if;
    end if;
    if new.invoice_id is not null then
      select portefeuille_id, client_id into v_parent_portfolio, v_parent_client
        from public.pilotage_invoices where id = new.invoice_id;
      if not found or v_parent_portfolio is distinct from new.portefeuille_id then
        raise exception 'La facture rapprochée doit appartenir au même portefeuille.';
      end if;
      if new.receipt_id is not null then
        select client_id into v_receipt_client
          from public.pilotage_receipts where id = new.receipt_id;
        if v_receipt_client is distinct from v_parent_client then
          raise exception 'Le règlement et la facture rapprochés doivent concerner le même client.';
        end if;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists pilotage_collection_forecast_portfolio_integrity
  on public.pilotage_collection_forecasts;
create trigger pilotage_collection_forecast_portfolio_integrity
before insert or update of portefeuille_id, client_id, invoice_id
on public.pilotage_collection_forecasts
for each row execute function public.pilotage_assert_collection_portfolio_links();

drop trigger if exists pilotage_receipt_allocation_portfolio_integrity
  on public.pilotage_receipt_allocations;
create trigger pilotage_receipt_allocation_portfolio_integrity
before insert or update of portefeuille_id, receipt_id, invoice_id
on public.pilotage_receipt_allocations
for each row execute function public.pilotage_assert_collection_portfolio_links();

drop trigger if exists pilotage_bank_transaction_portfolio_integrity
  on public.pilotage_bank_transactions;
create trigger pilotage_bank_transaction_portfolio_integrity
before insert or update of portefeuille_id, import_id
on public.pilotage_bank_transactions
for each row execute function public.pilotage_assert_collection_portfolio_links();

drop trigger if exists pilotage_bank_match_portfolio_integrity
  on public.pilotage_bank_matches;
create trigger pilotage_bank_match_portfolio_integrity
before insert or update of portefeuille_id, bank_transaction_id, receipt_id, invoice_id
on public.pilotage_bank_matches
for each row execute function public.pilotage_assert_collection_portfolio_links();
