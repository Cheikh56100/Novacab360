create or replace function public.pilotage_delete_davidsen_test_invoices(p_portefeuille_id text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_deleted integer;
begin
  if auth.uid() is null then raise exception 'Authentification requise.'; end if;
  if not public.pilotage_inventory_is_manager(p_portefeuille_id) then
    raise exception 'Seul un responsable autorisé du portefeuille peut supprimer ces factures de test.';
  end if;
  if exists (
    select 1 from public.pilotage_invoices i
    where i.portefeuille_id=p_portefeuille_id
      and i.source_system='myunisoft_excel'
      and upper(trim(coalesce(i.client_snapshot->>'name','')))='DAVIDSEN'
      and (
        exists(select 1 from public.pilotage_receipt_allocations a where a.invoice_id=i.id)
        or exists(select 1 from public.pilotage_bank_matches b where b.invoice_id=i.id)
        or exists(select 1 from public.pilotage_collection_forecasts f where f.invoice_id=i.id)
        or exists(select 1 from public.process_myunisoft_reconciliation_reviews r where r.invoice_id=i.id)
      )
  ) then raise exception 'Suppression refusée : au moins une facture possède un encaissement, un rapprochement ou un suivi associé.'; end if;

  delete from public.pilotage_invoices i
  where i.portefeuille_id=p_portefeuille_id
    and i.source_system='myunisoft_excel'
    and upper(trim(coalesce(i.client_snapshot->>'name','')))='DAVIDSEN';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;
revoke all on function public.pilotage_delete_davidsen_test_invoices(text) from public;
grant execute on function public.pilotage_delete_davidsen_test_invoices(text) to authenticated;
