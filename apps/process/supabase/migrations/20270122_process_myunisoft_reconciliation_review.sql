-- Novacab Process — file de rapprochement manuel MyUnisoft.
-- Cette étape conserve uniquement les décisions de rapprochement : aucune facture,
-- aucun règlement et aucun montant payé n'est créé ou modifié.
begin;

create table if not exists public.process_myunisoft_reconciliation_reviews (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  staging_entry_id uuid not null references public.process_myunisoft_entries_staging(id) on delete restrict,
  society_id text not null,
  classification text not null check (classification in ('invoice','payment','other','unresolved')),
  client_id text,
  invoice_id uuid references public.pilotage_invoices(id) on delete restrict,
  amount numeric(14,2) check (amount is null or amount >= 0),
  note text not null default '',
  status text not null default 'reviewed' check (status in ('reviewed','ignored')),
  reviewed_by uuid not null references auth.users(id),
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staging_entry_id),
  constraint process_myunisoft_review_invoice_classification_check
    check (classification <> 'invoice' or invoice_id is not null),
  constraint process_myunisoft_review_status_classification_check
    check ((status = 'ignored' and classification in ('other','unresolved')) or status = 'reviewed')
);

create index if not exists process_myunisoft_review_portfolio_idx
  on public.process_myunisoft_reconciliation_reviews(portefeuille_id, reviewed_at desc);

create table if not exists public.process_myunisoft_reconciliation_events (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  review_id uuid not null references public.process_myunisoft_reconciliation_reviews(id) on delete restrict,
  action text not null check (action in ('created','updated')),
  snapshot jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists process_myunisoft_review_events_idx
  on public.process_myunisoft_reconciliation_events(portefeuille_id, review_id, created_at desc);

alter table public.process_myunisoft_reconciliation_reviews enable row level security;
alter table public.process_myunisoft_reconciliation_events enable row level security;

 drop policy if exists process_myunisoft_reviews_read on public.process_myunisoft_reconciliation_reviews;
create policy process_myunisoft_reviews_read on public.process_myunisoft_reconciliation_reviews
  for select to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id));
revoke all on public.process_myunisoft_reconciliation_reviews from anon;
grant select on public.process_myunisoft_reconciliation_reviews to authenticated;
grant all on public.process_myunisoft_reconciliation_reviews to service_role;

drop policy if exists process_myunisoft_review_events_read on public.process_myunisoft_reconciliation_events;
create policy process_myunisoft_review_events_read on public.process_myunisoft_reconciliation_events
  for select to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id));
revoke all on public.process_myunisoft_reconciliation_events from anon;
grant select on public.process_myunisoft_reconciliation_events to authenticated;
grant all on public.process_myunisoft_reconciliation_events to service_role;

create or replace function public.pilotage_myunisoft_save_reconciliation(
  p_staging_entry_id uuid,
  p_classification text,
  p_invoice_id uuid default null,
  p_client_id text default null,
  p_amount numeric default null,
  p_note text default '',
  p_status text default 'reviewed'
) returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_entry public.process_myunisoft_entries_staging%rowtype;
  v_invoice public.pilotage_invoices%rowtype;
  v_review_id uuid;
  v_action text;
  v_snapshot jsonb;
begin
  if v_user is null then raise exception 'Authentification requise.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_staging_entry_id::text, 0));
  if p_classification not in ('invoice','payment','other','unresolved') then
    raise exception 'Classification invalide.';
  end if;
  if p_status not in ('reviewed','ignored') then raise exception 'Statut invalide.'; end if;
  if p_amount is not null and (p_amount < 0 or p_amount > 999999999999.99) then
    raise exception 'Montant invalide.';
  end if;

  select * into v_entry from public.process_myunisoft_entries_staging
    where id = p_staging_entry_id for share;
  if not found then raise exception 'Écriture MyUnisoft introuvable.'; end if;
  if not public.pilotage_inventory_is_manager(v_entry.portefeuille_id) then
    raise exception 'Droit de rapprochement refusé.';
  end if;

  if p_classification = 'invoice' and p_invoice_id is null then
    raise exception 'Une facture Novacab doit être sélectionnée pour cette classification.';
  end if;
  if p_classification = 'payment' and p_invoice_id is null and p_client_id is null then
    raise exception 'Un client doit être identifié pour rapprocher un règlement.';
  end if;
  if p_invoice_id is not null then
    select * into v_invoice from public.pilotage_invoices
      where id = p_invoice_id and portefeuille_id = v_entry.portefeuille_id;
    if not found then raise exception 'La facture ne relève pas de ce portefeuille.'; end if;
    if p_client_id is not null and p_client_id <> v_invoice.client_id then
      raise exception 'Le client sélectionné ne correspond pas à la facture.';
    end if;
  elsif p_client_id is not null and not exists (
    select 1 from public.clients c where c.id::text = p_client_id and c.portefeuille_id::text = v_entry.portefeuille_id
  ) then
    raise exception 'Le client ne relève pas de ce portefeuille.';
  end if;

  insert into public.process_myunisoft_reconciliation_reviews(
    portefeuille_id, staging_entry_id, society_id, classification, client_id,
    invoice_id, amount, note, status, reviewed_by, reviewed_at, updated_at
  ) values (
    v_entry.portefeuille_id, v_entry.id, v_entry.society_id, p_classification,
    case when p_invoice_id is not null then v_invoice.client_id else p_client_id end,
    p_invoice_id, p_amount, left(coalesce(p_note,''),2000), p_status, v_user, now(), now()
  )
  on conflict (staging_entry_id) do update set
    classification = excluded.classification,
    client_id = excluded.client_id,
    invoice_id = excluded.invoice_id,
    amount = excluded.amount,
    note = excluded.note,
    status = excluded.status,
    reviewed_by = excluded.reviewed_by,
    reviewed_at = excluded.reviewed_at,
    updated_at = excluded.updated_at
  returning id into v_review_id;

  select case when count(*) = 0 then 'created' else 'updated' end into v_action
    from public.process_myunisoft_reconciliation_events where review_id = v_review_id;
  v_snapshot := jsonb_build_object(
    'staging_entry_id', v_entry.id, 'external_entry_id', v_entry.external_entry_id,
    'classification', p_classification, 'invoice_id', p_invoice_id,
    'client_id', case when p_invoice_id is not null then v_invoice.client_id else p_client_id end,
    'amount', p_amount, 'status', p_status, 'note', left(coalesce(p_note,''),2000)
  );
  insert into public.process_myunisoft_reconciliation_events(portefeuille_id, review_id, action, snapshot, created_by)
    values(v_entry.portefeuille_id, v_review_id, v_action, v_snapshot, v_user);

  return v_review_id;
end;
$$;

revoke all on function public.pilotage_myunisoft_save_reconciliation(uuid,text,uuid,text,numeric,text,text) from public, anon;
grant execute on function public.pilotage_myunisoft_save_reconciliation(uuid,text,uuid,text,numeric,text,text) to authenticated;

commit;
