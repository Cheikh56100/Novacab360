-- NOVACAB PROCESS 0.6.316 — historique des évaluations de fiabilité client
-- Un instantané est conservé à chaque évolution de relationship.healthProfile.
begin;

create table if not exists public.pilotage_client_health_history (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  health_profile jsonb not null default '{}'::jsonb,
  changed_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists pilotage_client_health_history_lookup_idx
  on public.pilotage_client_health_history(portefeuille_id, client_id, created_at desc);

alter table public.pilotage_client_health_history enable row level security;
drop policy if exists pilotage_client_health_history_read on public.pilotage_client_health_history;
create policy pilotage_client_health_history_read on public.pilotage_client_health_history
for select to authenticated using (
  exists (select 1 from public.team t where t.auth_user_id=auth.uid()
    and coalesce(t.statut,'actif')='actif'
    and t.portefeuille_id=pilotage_client_health_history.portefeuille_id)
  and exists (select 1 from public.clients c where c.id::text=pilotage_client_health_history.client_id
    and c.portefeuille_id::text=pilotage_client_health_history.portefeuille_id)
);
grant select on public.pilotage_client_health_history to authenticated;

create or replace function public.pilotage_capture_client_health_history()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_health jsonb;
begin
  v_health := coalesce(new.relationship->'healthProfile', '{}'::jsonb);
  if tg_op = 'INSERT' then
    if v_health <> '{}'::jsonb then
      insert into public.pilotage_client_health_history(portefeuille_id,client_id,health_profile,changed_by)
      values(new.portefeuille_id,new.client_id,v_health,auth.uid());
    end if;
  elsif v_health is distinct from coalesce(old.relationship->'healthProfile', '{}'::jsonb) then
    insert into public.pilotage_client_health_history(portefeuille_id,client_id,health_profile,changed_by)
    values(new.portefeuille_id,new.client_id,v_health,coalesce(auth.uid(),new.updated_by));
  end if;
  return new;
end;
$$;
revoke all on function public.pilotage_capture_client_health_history() from public, anon, authenticated;

drop trigger if exists pilotage_client_health_history_capture on public.pilotage_client_profiles;
create trigger pilotage_client_health_history_capture
after insert or update of relationship on public.pilotage_client_profiles
for each row execute function public.pilotage_capture_client_health_history();

-- Point de départ pour les dossiers déjà évalués avant l'installation de l'historique.
insert into public.pilotage_client_health_history(portefeuille_id,client_id,health_profile,changed_by,created_at)
select p.portefeuille_id,p.client_id,coalesce(p.relationship->'healthProfile','{}'::jsonb),p.updated_by,p.updated_at
from public.pilotage_client_profiles p
where coalesce(p.relationship->'healthProfile','{}'::jsonb) <> '{}'::jsonb
  and not exists (
    select 1 from public.pilotage_client_health_history h
    where h.portefeuille_id=p.portefeuille_id and h.client_id=p.client_id
  );

commit;
