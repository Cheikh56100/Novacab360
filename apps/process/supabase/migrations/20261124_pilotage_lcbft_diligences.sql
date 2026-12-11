-- Suivi opérationnel des diligences LCB-FT, distinct de l'évaluation des risques.
create table if not exists public.lcbft_diligences (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text not null,
  title text not null check (length(trim(title)) between 3 and 180),
  category text not null default 'other' check (category in ('identification','beneficial_owners','activity','funds_origin','documents','ongoing_review','other')),
  description text not null default '',
  status text not null default 'planned' check (status in ('planned','in_progress','completed','not_applicable')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  assigned_to text not null default '',
  due_date date,
  completed_at timestamptz,
  document_id uuid references public.pilotage_client_documents(id) on delete set null,
  evidence_note text not null default '',
  created_by_user_id uuid not null default auth.uid(),
  updated_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lcbft_diligences_case_scope unique (id, case_id)
);
create index if not exists lcbft_diligences_case_status_idx on public.lcbft_diligences(case_id,status,due_date);

create table if not exists public.lcbft_diligence_history (
  id uuid primary key default gen_random_uuid(),
  diligence_id uuid not null references public.lcbft_diligences(id) on delete restrict,
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  action text not null check (action in ('created','updated')),
  snapshot jsonb not null,
  changed_by_user_id uuid not null default auth.uid(),
  changed_at timestamptz not null default now()
);
create index if not exists lcbft_diligence_history_case_idx on public.lcbft_diligence_history(case_id,changed_at desc);

alter table public.lcbft_diligences enable row level security;
alter table public.lcbft_diligence_history enable row level security;
drop policy if exists lcbft_diligences_read on public.lcbft_diligences;
create policy lcbft_diligences_read on public.lcbft_diligences for select to authenticated
using (portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_diligences.case_id and c.portefeuille_id=lcbft_diligences.portefeuille_id));
drop policy if exists lcbft_diligences_insert on public.lcbft_diligences;
create policy lcbft_diligences_insert on public.lcbft_diligences for insert to authenticated
with check (portefeuille_id=public.pilotage_my_portefeuille() and created_by_user_id=auth.uid() and updated_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_diligences.case_id and c.portefeuille_id=lcbft_diligences.portefeuille_id and c.client_id=lcbft_diligences.client_id) and (document_id is null or exists(select 1 from public.pilotage_client_documents d where d.id=document_id and d.client_id=lcbft_diligences.client_id and d.portefeuille_id=lcbft_diligences.portefeuille_id)));
drop policy if exists lcbft_diligences_update on public.lcbft_diligences;
create policy lcbft_diligences_update on public.lcbft_diligences for update to authenticated
using (portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_diligences.case_id and c.portefeuille_id=lcbft_diligences.portefeuille_id))
with check (portefeuille_id=public.pilotage_my_portefeuille() and updated_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_diligences.case_id and c.portefeuille_id=lcbft_diligences.portefeuille_id and c.client_id=lcbft_diligences.client_id) and (document_id is null or exists(select 1 from public.pilotage_client_documents d where d.id=document_id and d.client_id=lcbft_diligences.client_id and d.portefeuille_id=lcbft_diligences.portefeuille_id)));
drop policy if exists lcbft_diligence_history_read on public.lcbft_diligence_history;
create policy lcbft_diligence_history_read on public.lcbft_diligence_history for select to authenticated
using (portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_diligence_history.case_id and c.portefeuille_id=lcbft_diligence_history.portefeuille_id));
revoke update,delete on public.lcbft_diligence_history from authenticated;
grant select,insert,update on public.lcbft_diligences to authenticated;
grant select on public.lcbft_diligence_history to authenticated;

create or replace function public.lcbft_diligence_audit() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  insert into public.lcbft_diligence_history(diligence_id,case_id,portefeuille_id,action,snapshot,changed_by_user_id)
  values(new.id,new.case_id,new.portefeuille_id,case when tg_op='INSERT' then 'created' else 'updated' end,to_jsonb(new),auth.uid());
  return new;
end; $$;
drop trigger if exists lcbft_diligence_audit_trigger on public.lcbft_diligences;
create trigger lcbft_diligence_audit_trigger after insert or update on public.lcbft_diligences
for each row execute function public.lcbft_diligence_audit();
revoke all on function public.lcbft_diligence_audit() from public,anon;
