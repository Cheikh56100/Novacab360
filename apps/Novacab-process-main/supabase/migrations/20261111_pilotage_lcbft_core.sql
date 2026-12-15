-- Novacab Process — socle LCB-FT (phase 1)
-- Pré-requis : migrations Pilotage Lettres de mission déjà appliquées
-- Cette migration ne modifie aucune table Novacab.

create extension if not exists pgcrypto;

create table if not exists public.lcbft_cases (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text not null,
  status text not null default 'in_progress'
    check (status in ('to_open','in_progress','to_review','validated','update_required','closed')),
  risk_level text not null default 'undetermined'
    check (risk_level in ('undetermined','low','moderate','high')),
  vigilance_level text not null default 'undetermined'
    check (vigilance_level in ('undetermined','simplified','standard','enhanced')),
  observations text not null default '',
  last_reviewed_at timestamptz,
  next_review_at timestamptz,
  created_by_user_id uuid not null default auth.uid(),
  updated_by_user_id uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, client_id)
);

create index if not exists lcbft_cases_portfolio_updated_idx
  on public.lcbft_cases (portefeuille_id, updated_at desc);
create index if not exists lcbft_cases_client_idx
  on public.lcbft_cases (client_id);

create table if not exists public.lcbft_case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  actor_user_id uuid,
  event_type text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists lcbft_case_events_case_idx
  on public.lcbft_case_events (case_id, created_at desc);

create or replace function public.lcbft_case_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.lcbft_case_events(case_id, portefeuille_id, actor_user_id, event_type, after_data)
    values (new.id, new.portefeuille_id, auth.uid(), 'CASE_CREATED',
      jsonb_build_object('status',new.status,'risk_level',new.risk_level,'vigilance_level',new.vigilance_level));
    return new;
  end if;

  new.updated_at := now();
  insert into public.lcbft_case_events(case_id, portefeuille_id, actor_user_id, event_type, before_data, after_data)
  values (new.id, new.portefeuille_id, auth.uid(), 'CASE_UPDATED',
    jsonb_build_object('status',old.status,'risk_level',old.risk_level,'vigilance_level',old.vigilance_level,'observations',old.observations),
    jsonb_build_object('status',new.status,'risk_level',new.risk_level,'vigilance_level',new.vigilance_level,'observations',new.observations));
  return new;
end $$;

drop trigger if exists trg_lcbft_case_audit on public.lcbft_cases;
create trigger trg_lcbft_case_audit
before insert or update on public.lcbft_cases
for each row execute function public.lcbft_case_audit();

alter table public.lcbft_cases enable row level security;
alter table public.lcbft_case_events enable row level security;

drop policy if exists lcbft_cases_read on public.lcbft_cases;
create policy lcbft_cases_read on public.lcbft_cases
for select to authenticated
using (portefeuille_id = public.pilotage_my_portefeuille());

drop policy if exists lcbft_cases_insert on public.lcbft_cases;
create policy lcbft_cases_insert on public.lcbft_cases
for insert to authenticated
with check (
  portefeuille_id = public.pilotage_my_portefeuille()
  and created_by_user_id = auth.uid()
  and exists (select 1 from public.clients c where c.id::text = client_id)
);

drop policy if exists lcbft_cases_update on public.lcbft_cases;
create policy lcbft_cases_update on public.lcbft_cases
for update to authenticated
using (portefeuille_id = public.pilotage_my_portefeuille())
with check (
  portefeuille_id = public.pilotage_my_portefeuille()
  and updated_by_user_id = auth.uid()
);

-- Aucun droit DELETE : un dossier est clôturé, jamais effacé par l'interface.
drop policy if exists lcbft_events_read on public.lcbft_case_events;
create policy lcbft_events_read on public.lcbft_case_events
for select to authenticated
using (portefeuille_id = public.pilotage_my_portefeuille());

grant select, insert, update on public.lcbft_cases to authenticated;
grant select on public.lcbft_case_events to authenticated;
