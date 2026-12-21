-- Novacab Normal — Révision comptable v2 (outil opérationnel)
-- Migration ADDITIVE et idempotente : elle n'efface, ne renomme ni ne réécrit aucune donnée existante.
-- Elle ne touche ni à `annual_closings`, ni aux politiques RLS des autres tables.
-- Prérequis : 20261123_novacab_revision_comptable.sql (tables accounting_reviews / accounting_review_events)
-- À exécuter d'abord en préproduction, après sauvegarde.

-- 1) Dossier de révision : échéance et trace de validation (nullable : les révisions existantes restent valides)
alter table public.accounting_reviews add column if not exists date_echeance date;
alter table public.accounting_reviews add column if not exists validated_at timestamptz;
alter table public.accounting_reviews add column if not exists validated_by uuid;

create index if not exists accounting_reviews_echeance_idx on public.accounting_reviews(date_echeance);

-- 2) Anomalies de révision : constat, correction, validation
create table if not exists public.accounting_review_findings (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.accounting_reviews(id) on delete cascade,
  cycle_id text,                                  -- identifiant du cycle (ex. 'tresorerie'), libre pour ne pas figer la liste des cycles
  titre text not null,
  description text,
  gravite text not null default 'significative'
    check (gravite in ('mineure','significative','majeure')),
  montant_ecart numeric(14,2),
  statut text not null default 'ouverte'
    check (statut in ('ouverte','en_correction','corrigee','validee','non_retenue')),
  responsable_id text references public.team(id) on delete set null,
  echeance date,
  correction text,
  corrected_at timestamptz,
  corrected_by uuid,
  validated_at timestamptz,
  validated_by uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists accounting_review_findings_review_idx on public.accounting_review_findings(review_id);
create index if not exists accounting_review_findings_statut_idx on public.accounting_review_findings(statut);
create index if not exists accounting_review_findings_responsable_idx on public.accounting_review_findings(responsable_id);

drop trigger if exists accounting_review_findings_set_updated_at on public.accounting_review_findings;
create trigger accounting_review_findings_set_updated_at
before update on public.accounting_review_findings
for each row execute function public.set_updated_at();

-- 3) Accès : mêmes règles que le dossier de révision parent (via public.pilotage_can_access_client_id, déjà en place)
alter table public.accounting_review_findings enable row level security;

drop policy if exists accounting_review_findings_scope on public.accounting_review_findings;
create policy accounting_review_findings_scope
on public.accounting_review_findings for all
using (exists (
  select 1 from public.accounting_reviews r
  where r.id = accounting_review_findings.review_id
    and public.pilotage_can_access_client_id(r.portefeuille_id, r.client_id)
))
with check (exists (
  select 1 from public.accounting_reviews r
  where r.id = accounting_review_findings.review_id
    and public.pilotage_can_access_client_id(r.portefeuille_id, r.client_id)
));

grant select, insert, update, delete on public.accounting_review_findings to authenticated;

-- Les anomalies déjà saisies en texte libre dans accounting_reviews.cycles[].anomalies sont CONSERVÉES telles quelles.
-- L'application propose de les convertir une à une en anomalies suivies (action volontaire de l'utilisateur).
