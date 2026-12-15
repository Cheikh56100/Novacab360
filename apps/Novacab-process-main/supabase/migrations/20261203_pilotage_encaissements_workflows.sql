-- Finalisation des encaissements : écritures atomiques, traçabilité et contrôle du portefeuille.
-- À appliquer après 20261117, 20261118 et 20261119.

create or replace function public.pilotage_apply_receipt_allocation(
  p_portefeuille_id text,
  p_client_id text,
  p_invoice_id uuid,
  p_receipt_date date,
  p_amount numeric,
  p_payment_method text,
  p_bank_reference text,
  p_payer_label text,
  p_note text,
  p_source text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_receipt_id uuid;
  v_invoice public.pilotage_invoices%rowtype;
  v_paid numeric(14,2);
  v_total numeric(14,2);
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  if not exists(select 1 from public.team t where t.auth_user_id=v_user
    and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=p_portefeuille_id) then
    raise exception 'Accès refusé au portefeuille.';
  end if;
  if p_client_id is null or btrim(p_client_id)='' then raise exception 'Un client doit être sélectionné.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Le montant doit être positif.'; end if;
  if p_payment_method not in ('transfer','direct_debit','card','cheque','cash','other') then
    raise exception 'Mode de règlement invalide.';
  end if;

  if p_invoice_id is not null then
    select * into v_invoice from public.pilotage_invoices
      where id=p_invoice_id and portefeuille_id=p_portefeuille_id and client_id=p_client_id
      for update;
    if not found then raise exception 'Facture introuvable pour ce client et ce portefeuille.'; end if;
    if v_invoice.status not in ('issued','sent','partially_paid','overdue') then
      raise exception 'Cette facture ne peut pas recevoir de règlement dans son état actuel.';
    end if;
    v_total := coalesce((v_invoice.totals->>'ttc')::numeric,0);
    v_paid := coalesce(v_invoice.paid_amount,0);
    if p_amount > v_total-v_paid+0.005 then raise exception 'Le règlement dépasse le solde restant dû.'; end if;
  end if;

  insert into public.pilotage_receipts(portefeuille_id,client_id,receipt_date,amount,payment_method,
    bank_reference,payer_label,note,source,created_by)
  values(p_portefeuille_id,p_client_id,p_receipt_date,p_amount,p_payment_method,
    coalesce(p_bank_reference,''),coalesce(p_payer_label,''),coalesce(p_note,''),p_source,v_user)
  returning id into v_receipt_id;

  if p_invoice_id is not null then
    insert into public.pilotage_receipt_allocations(portefeuille_id,receipt_id,invoice_id,allocated_amount,created_by)
    values(p_portefeuille_id,v_receipt_id,p_invoice_id,p_amount,v_user);
    v_paid := v_paid+p_amount;
    update public.pilotage_invoices set paid_amount=v_paid,
      status=case when v_paid >= v_total-0.005 then 'paid' else 'partially_paid' end
      where id=p_invoice_id and portefeuille_id=p_portefeuille_id;
  end if;
  return v_receipt_id;
end $$;

create or replace function public.pilotage_register_receipt(
  p_portefeuille_id text,
  p_client_id text,
  p_invoice_id uuid,
  p_receipt_date date,
  p_amount numeric,
  p_payment_method text default 'transfer',
  p_bank_reference text default '',
  p_payer_label text default '',
  p_note text default ''
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_portfolio text; v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  v_portfolio := p_portefeuille_id;
  if v_portfolio is null or not exists(select 1 from public.team t where t.auth_user_id=v_user
    and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=v_portfolio) then
    raise exception 'Accès refusé au portefeuille.';
  end if;
  if p_invoice_id is not null and not exists(select 1 from public.pilotage_invoices i
    where i.id=p_invoice_id and i.portefeuille_id=v_portfolio and i.client_id=p_client_id) then
    raise exception 'La facture sélectionnée ne correspond pas au client.';
  end if;
  return public.pilotage_apply_receipt_allocation(v_portfolio,p_client_id,p_invoice_id,p_receipt_date,
    p_amount,p_payment_method,p_bank_reference,p_payer_label,p_note,'manual');
end $$;

create or replace function public.pilotage_confirm_bank_match(
  p_transaction_id uuid,
  p_invoice_id uuid
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_tx public.pilotage_bank_transactions%rowtype;
  v_invoice public.pilotage_invoices%rowtype;
  v_receipt_id uuid;
  v_user uuid := auth.uid();
  v_portfolio text;
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  select * into v_tx from public.pilotage_bank_transactions where id=p_transaction_id for update;
  if not found then raise exception 'Mouvement bancaire introuvable.'; end if;
  v_portfolio := v_tx.portefeuille_id;
  if not exists(select 1 from public.team t where t.auth_user_id=v_user
    and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=v_portfolio) then
    raise exception 'Accès refusé au portefeuille.';
  end if;
  if v_tx.status <> 'unmatched' or v_tx.amount <= 0 then
    raise exception 'Seuls les mouvements créditeurs non rapprochés peuvent être confirmés.';
  end if;
  select * into v_invoice from public.pilotage_invoices
    where id=p_invoice_id and portefeuille_id=v_portfolio for update;
  if not found then raise exception 'Facture introuvable dans ce portefeuille.'; end if;
  v_receipt_id := public.pilotage_apply_receipt_allocation(v_portfolio,v_invoice.client_id,p_invoice_id,
    v_tx.transaction_date,v_tx.amount,'transfer',v_tx.bank_reference,v_tx.counterparty,
    'Rapprochement bancaire confirmé : '||coalesce(v_tx.description,''),'bank_import');
  insert into public.pilotage_bank_matches(portefeuille_id,bank_transaction_id,receipt_id,invoice_id,
    match_type,confidence,status,created_by,confirmed_by,confirmed_at)
  values(v_portfolio,v_tx.id,v_receipt_id,p_invoice_id,'manual',100,'confirmed',v_user,v_user,now());
  update public.pilotage_bank_transactions set status='matched' where id=v_tx.id;
  return v_receipt_id;
end $$;

revoke all on function public.pilotage_apply_receipt_allocation(text,text,uuid,date,numeric,text,text,text,text,text) from public;
revoke all on function public.pilotage_register_receipt(text,text,uuid,date,numeric,text,text,text,text) from public;
revoke all on function public.pilotage_confirm_bank_match(uuid,uuid) from public;
grant execute on function public.pilotage_register_receipt(text,text,uuid,date,numeric,text,text,text,text) to authenticated;
grant execute on function public.pilotage_confirm_bank_match(uuid,uuid) to authenticated;
