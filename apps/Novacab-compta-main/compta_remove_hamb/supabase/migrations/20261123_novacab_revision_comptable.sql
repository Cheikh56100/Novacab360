-- Novacab Compta — Révision comptable par client et exercice
-- À exécuter une seule fois dans Supabase SQL Editor.
create table if not exists public.accounting_reviews (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null references public.clients(id) on delete cascade,
  period_label text not null,
  date_debut date not null,
  date_fin date not null,
  responsable_id text references public.team(id) on delete set null,
  relecteur_id text references public.team(id) on delete set null,
  statut text not null default 'a_preparer'
    check (statut in ('a_preparer','en_cours','a_valider','termine')),
  commentaire text,
  cycles jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint accounting_reviews_dates_check check (date_fin >= date_debut)
);

create index if not exists accounting_reviews_portefeuille_idx on public.accounting_reviews(portefeuille_id);
create index if not exists accounting_reviews_client_idx on public.accounting_reviews(client_id);
create index if not exists accounting_reviews_date_fin_idx on public.accounting_reviews(date_fin);
create index if not exists accounting_reviews_responsable_idx on public.accounting_reviews(responsable_id);
create unique index if not exists accounting_reviews_client_dates_uidx
  on public.accounting_reviews(client_id,date_debut,date_fin);

drop trigger if exists accounting_reviews_set_updated_at on public.accounting_reviews;
create trigger accounting_reviews_set_updated_at
before update on public.accounting_reviews
for each row execute function public.set_updated_at();

alter table public.accounting_reviews enable row level security;
drop policy if exists accounting_reviews_client_scope on public.accounting_reviews;
create policy accounting_reviews_client_scope
on public.accounting_reviews for all
using (public.pilotage_can_access_client_id(portefeuille_id,client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id,client_id));
grant select,insert,update,delete on public.accounting_reviews to authenticated;

-- Journal append-only : les utilisateurs autorisés peuvent lire et ajouter des événements,
-- mais aucune politique UPDATE/DELETE n'est créée.
create table if not exists public.accounting_review_events (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.accounting_reviews(id) on delete cascade,
  event_type text not null,
  description text not null,
  details jsonb not null default '{}'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists accounting_review_events_review_idx
  on public.accounting_review_events(review_id,created_at desc);
alter table public.accounting_review_events enable row level security;
drop policy if exists accounting_review_events_read_scope on public.accounting_review_events;
create policy accounting_review_events_read_scope
on public.accounting_review_events for select
using (exists (
  select 1 from public.accounting_reviews r
  where r.id=accounting_review_events.review_id
    and public.pilotage_can_access_client_id(r.portefeuille_id,r.client_id)
));
drop policy if exists accounting_review_events_insert_scope on public.accounting_review_events;
create policy accounting_review_events_insert_scope
on public.accounting_review_events for insert
with check (
  created_by=auth.uid()
  and exists (
    select 1 from public.accounting_reviews r
    where r.id=accounting_review_events.review_id
      and public.pilotage_can_access_client_id(r.portefeuille_id,r.client_id)
  )
);
grant select,insert on public.accounting_review_events to authenticated;
