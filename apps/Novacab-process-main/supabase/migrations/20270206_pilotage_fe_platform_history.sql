-- Novacab Process / Compta — Historique des choix de plateformes de facturation électronique.
-- L'historique débute à la date d'application de cette migration : aucun passé n'est reconstitué.
begin;

create table if not exists public.pilotage_fe_platform_history (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  event_type text not null check (event_type in ('baseline','changed')),
  old_platforms jsonb not null default '[]'::jsonb check (jsonb_typeof(old_platforms) = 'array'),
  new_platforms jsonb not null default '[]'::jsonb check (jsonb_typeof(new_platforms) = 'array'),
  old_pa_name text,
  new_pa_name text,
  old_chosen_by_client boolean,
  new_chosen_by_client boolean,
  effective_at timestamptz not null default now(),
  changed_by_user_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists pilotage_fe_platform_history_client_idx
  on public.pilotage_fe_platform_history (portefeuille_id, client_id, effective_at desc);

alter table public.pilotage_fe_platform_history enable row level security;
drop policy if exists pilotage_fe_platform_history_read on public.pilotage_fe_platform_history;
create policy pilotage_fe_platform_history_read
on public.pilotage_fe_platform_history for select to authenticated
using (
  public.is_super_admin()
  or exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
      and t.portefeuille_id::text = pilotage_fe_platform_history.portefeuille_id
  )
);
revoke insert, update, delete on public.pilotage_fe_platform_history from anon, authenticated;
grant select on public.pilotage_fe_platform_history to authenticated;

create or replace function public.capture_fe_platform_history()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.pilotage_fe_platform_history (
      portefeuille_id, client_id, event_type, new_platforms, new_pa_name,
      new_chosen_by_client, effective_at, changed_by_user_id
    ) values (
      new.portefeuille_id, new.client_id, 'baseline',
      coalesce(new.pa_platforms, '[]'::jsonb), new.pa_name,
      coalesce(new.pa_chosen_by_client, false), now(), coalesce(new.updated_by_user_id, auth.uid())
    );
    return new;
  end if;

  if old.pa_platforms is distinct from new.pa_platforms
     or old.pa_name is distinct from new.pa_name
     or old.pa_chosen_by_client is distinct from new.pa_chosen_by_client then
    insert into public.pilotage_fe_platform_history (
      portefeuille_id, client_id, event_type, old_platforms, new_platforms,
      old_pa_name, new_pa_name, old_chosen_by_client, new_chosen_by_client,
      effective_at, changed_by_user_id
    ) values (
      new.portefeuille_id, new.client_id, 'changed',
      coalesce(old.pa_platforms, '[]'::jsonb), coalesce(new.pa_platforms, '[]'::jsonb),
      old.pa_name, new.pa_name, coalesce(old.pa_chosen_by_client, false),
      coalesce(new.pa_chosen_by_client, false), now(), coalesce(new.updated_by_user_id, auth.uid())
    );
  end if;
  return new;
end;
$$;

revoke all on function public.capture_fe_platform_history() from public, anon, authenticated;
drop trigger if exists pilotage_fe_platform_history_capture on public.pilotage_fe_followup;
create trigger pilotage_fe_platform_history_capture
  after insert or update of pa_platforms, pa_name, pa_chosen_by_client
  on public.pilotage_fe_followup
  for each row execute function public.capture_fe_platform_history();

-- Photographie initiale explicite : elle marque le début de la conservation, sans prétendre
-- connaître les plateformes antérieures à la date de déploiement.
insert into public.pilotage_fe_platform_history (
  portefeuille_id, client_id, event_type, new_platforms, new_pa_name,
  new_chosen_by_client, effective_at, changed_by_user_id
)
select f.portefeuille_id, f.client_id, 'baseline', coalesce(f.pa_platforms, '[]'::jsonb),
       f.pa_name, coalesce(f.pa_chosen_by_client, false), now(), f.updated_by_user_id
from public.pilotage_fe_followup f
where not exists (
  select 1 from public.pilotage_fe_platform_history h
  where h.portefeuille_id = f.portefeuille_id and h.client_id = f.client_id
);

notify pgrst, 'reload schema';
commit;
