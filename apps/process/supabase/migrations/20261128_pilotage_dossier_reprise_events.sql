-- Journal chronologique append-only des reprises de dossiers.
create table if not exists public.pilotage_dossier_reprise_events (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  reprise_id uuid not null references public.pilotage_dossier_reprises(id) on delete cascade,
  event_type text not null check (event_type in ('created','status_changed','note')),
  from_status text,
  to_status text,
  description text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists pilotage_dossier_reprise_events_timeline_idx
  on public.pilotage_dossier_reprise_events(portefeuille_id,reprise_id,created_at desc);
alter table public.pilotage_dossier_reprise_events enable row level security;
drop policy if exists pilotage_dossier_reprise_events_select on public.pilotage_dossier_reprise_events;
create policy pilotage_dossier_reprise_events_select on public.pilotage_dossier_reprise_events
for select to authenticated using (exists (
  select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and (t.role='super_admin' or t.portefeuille_id=pilotage_dossier_reprise_events.portefeuille_id)
));
drop policy if exists pilotage_dossier_reprise_events_insert on public.pilotage_dossier_reprise_events;
create policy pilotage_dossier_reprise_events_insert on public.pilotage_dossier_reprise_events
for insert to authenticated with check (created_by=auth.uid() and exists (
  select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif'
  and (t.role='super_admin' or t.portefeuille_id=pilotage_dossier_reprise_events.portefeuille_id)
));
-- Aucun droit UPDATE/DELETE n'est accordé : les événements sont conservés comme journal append-only.
grant select, insert on public.pilotage_dossier_reprise_events to authenticated;

-- Enregistre aussi les reprises déjà présentes avant l'activation de la chronologie.
insert into public.pilotage_dossier_reprise_events
  (portefeuille_id,reprise_id,event_type,to_status,description,created_by,created_at)
select r.portefeuille_id,r.id,'created',r.status,
       case when r.kind='external' then 'Reprise externe déjà enregistrée' else 'Transfert interne déjà enregistré' end,
       r.created_by,r.created_at
from public.pilotage_dossier_reprises r
where not exists (select 1 from public.pilotage_dossier_reprise_events e where e.reprise_id=r.id and e.event_type='created');
