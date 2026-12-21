-- NOVACAB Temps: isolation stricte des données et validations par portefeuille.
-- Migration additive : ne supprime aucune saisie ni validation existante.

alter table public.novacab_time_week_validations
  drop constraint if exists novacab_time_week_validations_owner_id_week_start_key;

create unique index if not exists novacab_time_week_validations_owner_portfolio_week_uidx
  on public.novacab_time_week_validations(owner_id, portefeuille_id, week_start);

create index if not exists novacab_time_entries_portfolio_owner_date_idx
  on public.novacab_time_entries(portefeuille_id, owner_id, entry_date);

create index if not exists novacab_time_absences_portfolio_owner_date_idx
  on public.novacab_time_absences(portefeuille_id, owner_id, absence_date);

create index if not exists novacab_time_validations_portfolio_owner_week_idx
  on public.novacab_time_week_validations(portefeuille_id, owner_id, week_start desc);

-- Défense en profondeur : le portefeuille doit correspondre à une adhésion active
-- pour toute nouvelle saisie ou modification. Les politiques RLS restent actives.
create or replace function public.novacab_time_assert_active_portfolio()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1
      from public.team tm
     where tm.auth_user_id = (select auth.uid())
       and tm.portefeuille_id = new.portefeuille_id
       and tm.statut in ('actif', 'active')
  ) then
    raise exception 'Aucun accès actif au portefeuille sélectionné pour NOVACAB Temps.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists novacab_time_entries_assert_active_portfolio on public.novacab_time_entries;
create trigger novacab_time_entries_assert_active_portfolio
before insert or update of portefeuille_id on public.novacab_time_entries
for each row execute function public.novacab_time_assert_active_portfolio();

drop trigger if exists novacab_time_absences_assert_active_portfolio on public.novacab_time_absences;
create trigger novacab_time_absences_assert_active_portfolio
before insert or update of portefeuille_id on public.novacab_time_absences
for each row execute function public.novacab_time_assert_active_portfolio();

drop trigger if exists novacab_time_validations_assert_active_portfolio on public.novacab_time_week_validations;
create trigger novacab_time_validations_assert_active_portfolio
before insert or update of portefeuille_id on public.novacab_time_week_validations
for each row execute function public.novacab_time_assert_active_portfolio();
