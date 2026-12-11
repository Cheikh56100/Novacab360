-- NOVACAB PROCESS 0.6.100 — Historique des évolutions tarifaires par client.
-- Chaque état tarifaire est conservé avec sa date d'effet ; les anciens tarifs ne sont jamais écrasés.

create table if not exists public.pilotage_client_fee_history (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  honoraires jsonb not null default '{}'::jsonb,
  effective_date date not null default current_date,
  recorded_at timestamptz not null default now(),
  change_type text not null default 'modification' check (change_type in ('initial','modification'))
);

create index if not exists pilotage_client_fee_history_lookup_idx
  on public.pilotage_client_fee_history(portefeuille_id, client_id, effective_date desc, recorded_at desc);

alter table public.pilotage_client_fee_history enable row level security;
drop policy if exists pilotage_client_fee_history_read on public.pilotage_client_fee_history;
create policy pilotage_client_fee_history_read on public.pilotage_client_fee_history
  for select to authenticated
  using (
    exists(select 1 from public.team t where t.auth_user_id=auth.uid()
      and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=pilotage_client_fee_history.portefeuille_id)
    and exists(select 1 from public.clients c where c.id::text=pilotage_client_fee_history.client_id
      and c.portefeuille_id::text=pilotage_client_fee_history.portefeuille_id)
  );
revoke all on public.pilotage_client_fee_history from anon;
grant select on public.pilotage_client_fee_history to authenticated;

create or replace function public.capture_pilotage_client_fee_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  effective_day date;
begin
  if tg_op = 'UPDATE' and (
    jsonb_build_object(
      'compta_ht_annuel', new.honoraires->'compta_ht_annuel',
      'compta_ttc_annuel', new.honoraires->'compta_ttc_annuel',
      'paie_active', new.honoraires->'paie_active',
      'paie_ht_mensuel', new.honoraires->'paie_ht_mensuel',
      'paie_ttc_mensuel', new.honoraires->'paie_ttc_mensuel',
      'date_effet', new.honoraires->'date_effet',
      'statut', new.honoraires->'statut'
    ) is not distinct from jsonb_build_object(
      'compta_ht_annuel', old.honoraires->'compta_ht_annuel',
      'compta_ttc_annuel', old.honoraires->'compta_ttc_annuel',
      'paie_active', old.honoraires->'paie_active',
      'paie_ht_mensuel', old.honoraires->'paie_ht_mensuel',
      'paie_ttc_mensuel', old.honoraires->'paie_ttc_mensuel',
      'date_effet', old.honoraires->'date_effet',
      'statut', old.honoraires->'statut'
    )
  ) then
    return new;
  end if;

  if coalesce(new.honoraires, '{}'::jsonb) = '{}'::jsonb then
    return new;
  end if;

  begin
    effective_day := nullif(new.honoraires->>'date_effet','')::date;
  exception when others then
    effective_day := null;
  end;
  effective_day := coalesce(effective_day, current_date);

  insert into public.pilotage_client_fee_history
    (portefeuille_id, client_id, honoraires, effective_date, change_type)
  values
    (new.portefeuille_id, new.client_id, new.honoraires, effective_day,
      case when tg_op = 'INSERT' then 'initial' else 'modification' end);

  return new;
end;
$$;

drop trigger if exists pilotage_client_fee_history_capture on public.pilotage_client_profiles;
create trigger pilotage_client_fee_history_capture
after insert or update on public.pilotage_client_profiles
for each row execute function public.capture_pilotage_client_fee_history();

-- Point de départ pour les dossiers déjà renseignés avant l'installation de l'historique.
insert into public.pilotage_client_fee_history
  (portefeuille_id, client_id, honoraires, effective_date, change_type)
select p.portefeuille_id, p.client_id, p.honoraires,
  case when (p.honoraires->>'date_effet') ~ '^\d{4}-\d{2}-\d{2}$' then (p.honoraires->>'date_effet')::date else coalesce(p.updated_at::date, current_date) end, 'initial'
from public.pilotage_client_profiles p
where coalesce(p.honoraires, '{}'::jsonb) <> '{}'::jsonb
  and not exists (
    select 1 from public.pilotage_client_fee_history h
    where h.portefeuille_id=p.portefeuille_id and h.client_id=p.client_id and h.change_type='initial'
  );

comment on table public.pilotage_client_fee_history is
  'Historique immuable des tarifs contractuels de comptabilité et de paie par dossier client.';
notify pgrst, 'reload schema';
