-- Préparation hors ligne : historique des évaluations professionnelles LCB-FT.
-- À appliquer uniquement après validation sur une base isolée.
-- Ne modifie aucune table de l'application Novacab.

create table if not exists public.lcbft_risk_assessments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  questionnaire_id uuid not null references public.lcbft_questionnaires(id) on delete restrict,
  risk_level text not null check (risk_level in ('low','moderate','high')),
  vigilance_level text not null check (vigilance_level in ('simplified','standard','enhanced')),
  factors jsonb not null default '[]'::jsonb check (jsonb_typeof(factors) = 'array'),
  axis_levels jsonb not null default '{"localisation":"low","client":"low","mission":"low","activite":"low"}'::jsonb check (jsonb_typeof(axis_levels) = 'object'),
  observations text not null default '',
  justification text not null check (length(btrim(justification)) > 0),
  created_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint lcbft_risk_assessment_factors_nonempty check (jsonb_array_length(factors) > 0)
);

alter table public.lcbft_risk_assessments add column if not exists axis_levels jsonb not null default '{"localisation":"low","client":"low","mission":"low","activite":"low"}'::jsonb;
alter table public.lcbft_risk_assessments add column if not exists observations text not null default '';

create index if not exists lcbft_risk_assessments_case_created_idx
  on public.lcbft_risk_assessments (case_id, created_at desc);

alter table public.lcbft_risk_assessments enable row level security;

 drop policy if exists lcbft_risk_assessments_read on public.lcbft_risk_assessments;
create policy lcbft_risk_assessments_read on public.lcbft_risk_assessments
for select to authenticated
using (portefeuille_id = public.pilotage_my_portefeuille());

drop policy if exists lcbft_risk_assessments_insert on public.lcbft_risk_assessments;
create policy lcbft_risk_assessments_insert on public.lcbft_risk_assessments
for insert to authenticated
with check (
  portefeuille_id = public.pilotage_my_portefeuille()
  and created_by_user_id = auth.uid()
  and exists (
    select 1 from public.lcbft_cases c
    where c.id = case_id and c.portefeuille_id = public.pilotage_my_portefeuille()
  )
  and exists (
    select 1 from public.lcbft_questionnaires q
    where q.id = questionnaire_id and q.case_id = lcbft_risk_assessments.case_id and q.status = 'validated'
  )
);

-- Historique append-only : aucun droit UPDATE ou DELETE n'est accordé.
revoke all on public.lcbft_risk_assessments from anon, authenticated;
grant select, insert on public.lcbft_risk_assessments to authenticated;

-- Synchronise le résumé du dossier à chaque nouvelle évaluation.
-- La fonction est limitée à la mise à jour du dossier lié à la ligne insérée.
create or replace function public.lcbft_sync_case_risk_from_assessment()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.lcbft_cases
     set risk_level = new.risk_level,
         vigilance_level = new.vigilance_level,
         last_reviewed_at = new.created_at,
         updated_by_user_id = new.created_by_user_id
   where id = new.case_id
     and portefeuille_id = new.portefeuille_id;
  return new;
end;
$$;

revoke all on function public.lcbft_sync_case_risk_from_assessment() from public, anon, authenticated;
drop trigger if exists trg_lcbft_sync_case_risk on public.lcbft_risk_assessments;
create trigger trg_lcbft_sync_case_risk
after insert on public.lcbft_risk_assessments
for each row execute function public.lcbft_sync_case_risk_from_assessment();
