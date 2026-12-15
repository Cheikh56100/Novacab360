-- Registre factuel des opérations / événements atypiques. Ce registre ne stocke
-- aucune information relative à une éventuelle déclaration de soupçon.
create table if not exists public.lcbft_sensitive_operations (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text not null,
  event_date date not null,
  operation_type text not null default 'other' check (operation_type in ('amount','frequency','complexity','profile','third_party','geography','cash','other')),
  reference text not null default '',
  amount numeric(18,2) check (amount is null or amount >= 0),
  currency text not null default 'EUR' check (length(currency)=3),
  description text not null check (length(trim(description)) between 3 and 5000),
  detection_source text not null default '',
  analysis text not null default '',
  conclusion text not null default 'pending' check (conclusion in ('pending','explained','additional_checks','internal_escalation')),
  status text not null default 'open' check (status in ('open','in_review','awaiting_info','closed')),
  assigned_to text not null default '',
  follow_up_date date,
  document_id uuid references public.pilotage_client_documents(id) on delete set null,
  created_by_user_id uuid not null default auth.uid(),
  updated_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lcbft_sensitive_operations_case_status_idx on public.lcbft_sensitive_operations(case_id,status,follow_up_date);
create index if not exists lcbft_sensitive_operations_case_date_idx on public.lcbft_sensitive_operations(case_id,event_date desc);

create table if not exists public.lcbft_sensitive_operation_history (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.lcbft_sensitive_operations(id) on delete restrict,
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  action text not null check (action in ('created','updated')),
  snapshot jsonb not null,
  changed_by_user_id uuid not null default auth.uid(),
  changed_at timestamptz not null default now()
);
create index if not exists lcbft_sensitive_operation_history_case_idx on public.lcbft_sensitive_operation_history(case_id,changed_at desc);

alter table public.lcbft_sensitive_operations enable row level security;
alter table public.lcbft_sensitive_operation_history enable row level security;
drop policy if exists lcbft_sensitive_operations_read on public.lcbft_sensitive_operations;
create policy lcbft_sensitive_operations_read on public.lcbft_sensitive_operations for select to authenticated
using (portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_sensitive_operations.case_id and c.portefeuille_id=lcbft_sensitive_operations.portefeuille_id and c.client_id=lcbft_sensitive_operations.client_id));
drop policy if exists lcbft_sensitive_operations_insert on public.lcbft_sensitive_operations;
create policy lcbft_sensitive_operations_insert on public.lcbft_sensitive_operations for insert to authenticated
with check (portefeuille_id=public.pilotage_my_portefeuille() and created_by_user_id=auth.uid() and updated_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_sensitive_operations.case_id and c.portefeuille_id=lcbft_sensitive_operations.portefeuille_id and c.client_id=lcbft_sensitive_operations.client_id) and (document_id is null or exists(select 1 from public.pilotage_client_documents d where d.id=document_id and d.client_id=lcbft_sensitive_operations.client_id and d.portefeuille_id=lcbft_sensitive_operations.portefeuille_id)));
drop policy if exists lcbft_sensitive_operations_update on public.lcbft_sensitive_operations;
create policy lcbft_sensitive_operations_update on public.lcbft_sensitive_operations for update to authenticated
using (portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_sensitive_operations.case_id and c.portefeuille_id=lcbft_sensitive_operations.portefeuille_id))
with check (portefeuille_id=public.pilotage_my_portefeuille() and updated_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_sensitive_operations.case_id and c.portefeuille_id=lcbft_sensitive_operations.portefeuille_id and c.client_id=lcbft_sensitive_operations.client_id) and (document_id is null or exists(select 1 from public.pilotage_client_documents d where d.id=document_id and d.client_id=lcbft_sensitive_operations.client_id and d.portefeuille_id=lcbft_sensitive_operations.portefeuille_id)));
drop policy if exists lcbft_sensitive_operation_history_read on public.lcbft_sensitive_operation_history;
create policy lcbft_sensitive_operation_history_read on public.lcbft_sensitive_operation_history for select to authenticated
using (portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_sensitive_operation_history.case_id and c.portefeuille_id=lcbft_sensitive_operation_history.portefeuille_id));
revoke update,delete on public.lcbft_sensitive_operation_history from authenticated;
grant select,insert,update on public.lcbft_sensitive_operations to authenticated;
grant select on public.lcbft_sensitive_operation_history to authenticated;

create or replace function public.lcbft_sensitive_operation_audit() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  insert into public.lcbft_sensitive_operation_history(operation_id,case_id,portefeuille_id,action,snapshot,changed_by_user_id)
  values(new.id,new.case_id,new.portefeuille_id,case when tg_op='INSERT' then 'created' else 'updated' end,to_jsonb(new),auth.uid());
  return new;
end; $$;
drop trigger if exists lcbft_sensitive_operation_audit_trigger on public.lcbft_sensitive_operations;
create trigger lcbft_sensitive_operation_audit_trigger after insert or update on public.lcbft_sensitive_operations
for each row execute function public.lcbft_sensitive_operation_audit();
revoke all on function public.lcbft_sensitive_operation_audit() from public,anon;
