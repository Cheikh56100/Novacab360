-- Novacab Compta 0.6.77 — État d'avancement de la révision comptable
-- Migration additive et idempotente : aucune donnée existante n'est supprimée.

create table if not exists public.accounting_review_progress (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  review_id uuid not null references public.accounting_reviews(id) on delete cascade,
  client_id text not null references public.clients(id) on delete cascade,
  annee integer not null,
  mois integer not null check (mois between 1 and 12),
  categorie text not null check (categorie in ('achats','ventes','banque','salaires','autres')),
  traite boolean not null default false,
  traite_par uuid,
  traite_le timestamptz,
  controle boolean not null default false,
  controle_par uuid,
  controle_le timestamptz,
  na boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint accounting_review_progress_unique unique (client_id, annee, mois, categorie),
  constraint accounting_review_progress_consistency check ((not controle or traite) and (not na or (not traite and not controle)))
);

create index if not exists accounting_review_progress_portfolio_year_idx on public.accounting_review_progress(portefeuille_id, annee);
create index if not exists accounting_review_progress_client_year_month_idx on public.accounting_review_progress(client_id, annee, mois);
create index if not exists accounting_review_progress_review_idx on public.accounting_review_progress(review_id);

alter table public.accounting_review_progress enable row level security;
drop policy if exists accounting_review_progress_scope on public.accounting_review_progress;
create policy accounting_review_progress_scope on public.accounting_review_progress for all
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));
grant select, insert, update, delete on public.accounting_review_progress to authenticated;

create table if not exists public.accounting_review_progress_comments (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  review_id uuid not null references public.accounting_reviews(id) on delete cascade,
  client_id text not null references public.clients(id) on delete cascade,
  annee integer not null,
  mois integer not null check (mois between 1 and 12),
  categorie text not null check (categorie in ('achats','ventes','banque','salaires','autres')),
  texte text not null check (length(trim(texte)) > 0),
  created_by uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists accounting_review_progress_comments_scope_idx on public.accounting_review_progress_comments(portefeuille_id, annee, client_id, mois, categorie, created_at desc);

alter table public.accounting_review_progress_comments enable row level security;
drop policy if exists accounting_review_progress_comments_read_scope on public.accounting_review_progress_comments;
create policy accounting_review_progress_comments_read_scope on public.accounting_review_progress_comments for select
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists accounting_review_progress_comments_insert_scope on public.accounting_review_progress_comments;
create policy accounting_review_progress_comments_insert_scope on public.accounting_review_progress_comments for insert
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
grant select, insert on public.accounting_review_progress_comments to authenticated;

-- Le journal existant reste append-only et conserve ses règles RLS d'origine.
