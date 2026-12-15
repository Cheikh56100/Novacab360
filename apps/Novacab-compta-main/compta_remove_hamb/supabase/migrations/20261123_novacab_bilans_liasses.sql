-- Novacab Compta — Bilans & Liasses fiscales
-- Planning interne des clôtures, sorties de bilans et dépôts de liasses.

create table if not exists public.annual_closings (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  exercice integer not null check (exercice between 2000 and 2100),
  date_cloture date,
  date_previsionnelle_sortie date,
  date_reception_pieces date,
  date_debut_travaux date,
  date_validation date,
  date_depot_liasse date,
  responsable_id text not null references public.team(id) on delete restrict,
  relecteur_id text references public.team(id) on delete set null,
  statut text not null default 'a_planifier'
    check (statut in ('a_planifier','pieces_attendues','en_preparation','en_revision','a_valider','valide','depose')),
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint annual_closings_client_exercice_unique unique (client_id, exercice)
);

create index if not exists annual_closings_portfolio_idx on public.annual_closings(portefeuille_id);
create index if not exists annual_closings_client_idx on public.annual_closings(client_id);
create index if not exists annual_closings_forecast_idx on public.annual_closings(date_previsionnelle_sortie);
create index if not exists annual_closings_status_idx on public.annual_closings(statut);

create or replace function public.novacab_set_annual_closing_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists annual_closings_updated_at_trigger on public.annual_closings;
create trigger annual_closings_updated_at_trigger
before update on public.annual_closings
for each row execute function public.novacab_set_annual_closing_updated_at();

alter table public.annual_closings enable row level security;
drop policy if exists annual_closings_select on public.annual_closings;
create policy annual_closings_select on public.annual_closings
for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists annual_closings_insert on public.annual_closings;
create policy annual_closings_insert on public.annual_closings
for insert to authenticated
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists annual_closings_update on public.annual_closings;
create policy annual_closings_update on public.annual_closings
for update to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists annual_closings_delete on public.annual_closings;
create policy annual_closings_delete on public.annual_closings
for delete to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

grant select, insert, update, delete on public.annual_closings to authenticated;
notify pgrst, 'reload schema';
