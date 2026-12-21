-- Novacab Compta — Suivi de production par client et période
-- À exécuter une seule fois dans Supabase SQL Editor.
create table if not exists public.production_periods (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null references public.clients(id) on delete cascade,
  period_label text not null,
  date_debut date not null,
  date_fin date not null,
  responsable_id text references public.team(id) on delete set null,
  relecteur_id text references public.team(id) on delete set null,
  priorite text not null default 'normale'
    check (priorite in ('faible','normale','haute','urgente')),
  statut text not null default 'a_preparer'
    check (statut in ('a_preparer','en_cours','en_attente','bloque','termine')),
  commentaire text,
  blocage text,
  steps jsonb not null default '[
    {"id":"preparation","label":"À préparer","status":"a_faire","note":""},
    {"id":"production","label":"En production","status":"a_faire","note":""},
    {"id":"controle","label":"En contrôle","status":"a_faire","note":""},
    {"id":"attente","label":"En attente","status":"a_faire","note":""},
    {"id":"validation","label":"Validé / terminé","status":"a_faire","note":""}
  ]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint production_periods_dates_check check (date_fin >= date_debut)
);

create index if not exists production_periods_portefeuille_idx
  on public.production_periods(portefeuille_id);
create index if not exists production_periods_client_idx
  on public.production_periods(client_id);
create index if not exists production_periods_date_fin_idx
  on public.production_periods(date_fin);
create index if not exists production_periods_responsable_idx
  on public.production_periods(responsable_id);

create unique index if not exists production_periods_client_dates_uidx
  on public.production_periods(client_id,date_debut,date_fin);

drop trigger if exists production_periods_set_updated_at on public.production_periods;
create trigger production_periods_set_updated_at
before update on public.production_periods
for each row execute function public.set_updated_at();

alter table public.production_periods enable row level security;

drop policy if exists production_periods_client_scope on public.production_periods;
create policy production_periods_client_scope
on public.production_periods
for all
using (public.pilotage_can_access_client_id(portefeuille_id,client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id,client_id));

-- Les privilèges SQL autorisent l'accès authentifié ; la RLS reste le filtre de sécurité.
grant select, insert, update, delete on public.production_periods to authenticated;
