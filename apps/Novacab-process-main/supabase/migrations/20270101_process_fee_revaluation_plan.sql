-- NOVACAB PROCESS 0.6.103 — Plan annuel de revalorisation des honoraires.
-- Les propositions sont séparées des honoraires contractuels. Seule l'action explicite
-- d'application met à jour la fiche client ; le trigger 0.6.100 conserve alors l'historique.

create table if not exists public.process_fee_revaluation_plans (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  client_name_snapshot text not null,
  campaign_year integer not null check (campaign_year between 2000 and 2200),
  rate_percent numeric(5,2) not null check (rate_percent > 0 and rate_percent <= 100),
  current_annual_ht numeric(14,2) not null check (current_annual_ht >= 0),
  proposed_annual_ht numeric(14,2) not null check (proposed_annual_ht >= 0),
  annual_gain_ht numeric(14,2) not null,
  effective_date date not null,
  current_honoraires jsonb not null,
  proposed_honoraires jsonb not null,
  status text not null default 'a_valider' check (status in ('a_valider','validee','refusee','appliquee')),
  notes text not null default '',
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  applied_by uuid references auth.users(id) on delete set null,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists process_fee_revaluation_plan_unique_active_idx
  on public.process_fee_revaluation_plans(portefeuille_id, client_id, campaign_year)
  where status <> 'refusee';

create index if not exists process_fee_revaluation_plan_scope_idx
  on public.process_fee_revaluation_plans(portefeuille_id, campaign_year desc, status, effective_date);

alter table public.process_fee_revaluation_plans enable row level security;
drop policy if exists process_fee_revaluation_plan_select on public.process_fee_revaluation_plans;
create policy process_fee_revaluation_plan_select on public.process_fee_revaluation_plans
  for select to authenticated using (public.process_is_admin(portefeuille_id));
drop policy if exists process_fee_revaluation_plan_insert on public.process_fee_revaluation_plans;
create policy process_fee_revaluation_plan_insert on public.process_fee_revaluation_plans
  for insert to authenticated with check (created_by=auth.uid() and public.process_is_admin(portefeuille_id)
    and status='a_valider'
    and exists(select 1 from public.clients c where c.id::text=process_fee_revaluation_plans.client_id and c.portefeuille_id::text=process_fee_revaluation_plans.portefeuille_id));
drop policy if exists process_fee_revaluation_plan_update on public.process_fee_revaluation_plans;
create policy process_fee_revaluation_plan_update on public.process_fee_revaluation_plans
  for update to authenticated using (public.process_is_admin(portefeuille_id))
  with check (public.process_is_admin(portefeuille_id));
revoke all on public.process_fee_revaluation_plans from anon;
grant select, insert, update on public.process_fee_revaluation_plans to authenticated;


create or replace function public.process_guard_fee_revaluation_plan_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'a_valider' then raise exception 'Une proposition doit commencer au statut À valider'; end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if not public.process_is_admin(old.portefeuille_id) then
      raise exception 'Droits direction requis' using errcode='42501';
    end if;
    if old.status = 'a_valider' and new.status in ('validee','refusee') then
      if new.approved_by is distinct from auth.uid() or new.approved_at is null then
        raise exception 'Décision de validation incomplète';
      end if;
    elsif old.status = 'validee' and new.status = 'appliquee' then
      if new.applied_by is distinct from auth.uid() or new.applied_at is null then
        raise exception 'Application non autorisée';
      end if;
    else
      raise exception 'Transition de statut non autorisée';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists process_fee_revaluation_plan_status_guard on public.process_fee_revaluation_plans;
create trigger process_fee_revaluation_plan_status_guard
before insert or update of status on public.process_fee_revaluation_plans
for each row execute function public.process_guard_fee_revaluation_plan_status();

create or replace function public.process_apply_fee_revaluation(p_plan_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.process_fee_revaluation_plans%rowtype;
  v_profile public.pilotage_client_profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise' using errcode='42501';
  end if;

  select * into v_plan
  from public.process_fee_revaluation_plans
  where id=p_plan_id
  for update;

  if not found then raise exception 'Proposition introuvable'; end if;
  if not public.process_is_admin(v_plan.portefeuille_id) then
    raise exception 'Droits direction requis' using errcode='42501';
  end if;
  if v_plan.status <> 'validee' then
    raise exception 'Seule une proposition validée peut être appliquée';
  end if;
  if v_plan.effective_date > current_date then
    raise exception 'La date d’effet prévue n’est pas encore atteinte';
  end if;

  select * into v_profile
  from public.pilotage_client_profiles
  where portefeuille_id=v_plan.portefeuille_id and client_id=v_plan.client_id
  for update;

  if not found then raise exception 'Fiche client introuvable'; end if;
  if coalesce(v_profile.honoraires,'{}'::jsonb) is distinct from v_plan.current_honoraires then
    raise exception 'Les honoraires du client ont changé depuis la proposition. Créez une nouvelle proposition à partir du tarif actuel.';
  end if;

  update public.pilotage_client_profiles
  set honoraires=v_plan.proposed_honoraires,
      updated_by=auth.uid(),
      updated_at=now()
  where id=v_profile.id;

  update public.process_fee_revaluation_plans
  set status='appliquee', applied_by=auth.uid(), applied_at=now(), updated_at=now()
  where id=v_plan.id;
end;
$$;

revoke all on function public.process_apply_fee_revaluation(uuid) from public, anon;
grant execute on function public.process_apply_fee_revaluation(uuid) to authenticated;

comment on table public.process_fee_revaluation_plans is
  'Propositions annuelles de revalorisation des honoraires ; les tarifs réels ne changent qu’au déclenchement explicite de process_apply_fee_revaluation.';
notify pgrst, 'reload schema';
revoke all on function public.process_guard_fee_revaluation_plan_status() from public, anon;
