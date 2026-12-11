-- Novacab Compta — AUTRES MISSIONS (Social, Juridique, Documents, Temps, Alertes)
-- Principe : Novacab SUIT, ORGANISE, MESURE et ALERTE. Il ne réalise pas les prestations métiers.
-- Prérequis : tables public.clients et public.team, fonction public.pilotage_can_access_client_id(text, text).
-- À exécuter une seule fois dans Supabase SQL Editor (préproduction d'abord).

create or replace function public.novacab_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Missions (espaces Social et Juridique)
-- ---------------------------------------------------------------------------
create table if not exists public.other_missions (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  espace text not null check (espace in ('social','juridique')),
  categorie text,
  intitule text not null,
  responsable_id text not null references public.team(id) on delete restrict,
  controleur_id text references public.team(id) on delete set null,
  priorite text not null default 'normale' check (priorite in ('faible','normale','haute','urgente')),
  date_demande date not null default current_date,
  echeance date,
  date_debut date,
  statut text not null default 'a_demarrer'
    check (statut in ('a_demarrer','en_cours','en_attente','realisee','controlee','annulee')),
  documents_recus text not null default 'non' check (documents_recus in ('non','partiel','oui','na')),
  attente_motif text check (attente_motif is null or attente_motif in ('client','documents','informations','administration','interne','autre')),
  attente_detail text,
  attente_depuis date,
  date_realisation date,
  date_controle date,
  controle_par text references public.team(id) on delete set null,
  nb_retours integer not null default 0 check (nb_retours >= 0),
  probleme text,
  temps_prevu_minutes integer check (temps_prevu_minutes is null or temps_prevu_minutes >= 0),
  commentaire text,
  historique jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint other_missions_echeance_check check (echeance is null or echeance >= date_demande),
  constraint other_missions_controle_check check (statut <> 'controlee' or (date_realisation is not null and date_controle is not null)),
  constraint other_missions_realisee_check check (statut <> 'realisee' or date_realisation is not null),
  constraint other_missions_attente_check check (statut <> 'en_attente' or attente_motif is not null)
);

create index if not exists other_missions_portfolio_idx on public.other_missions(portefeuille_id);
create index if not exists other_missions_client_idx on public.other_missions(client_id);
create index if not exists other_missions_espace_statut_idx on public.other_missions(espace, statut);
create index if not exists other_missions_echeance_idx on public.other_missions(echeance);
create index if not exists other_missions_responsable_idx on public.other_missions(responsable_id);

-- ---------------------------------------------------------------------------
-- 2. Pièces et documents attendus / reçus / contrôlés
-- ---------------------------------------------------------------------------
create table if not exists public.mission_documents (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  periode_label text,
  libelle text not null,
  categorie text not null default 'comptable'
    check (categorie in ('comptable','banque','social','juridique','fiscal','autre')),
  statut text not null default 'attendu'
    check (statut in ('attendu','manquant','recu','controle','refuse','non_applicable')),
  responsable_id text references public.team(id) on delete set null,
  date_attendue date,
  date_reception date,
  date_controle date,
  nb_relances integer not null default 0 check (nb_relances >= 0),
  derniere_relance date,
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mission_documents_portfolio_idx on public.mission_documents(portefeuille_id);
create index if not exists mission_documents_client_idx on public.mission_documents(client_id);
create index if not exists mission_documents_statut_idx on public.mission_documents(statut);
create index if not exists mission_documents_attendue_idx on public.mission_documents(date_attendue);

-- ---------------------------------------------------------------------------
-- 3. Temps passé
-- ---------------------------------------------------------------------------
create table if not exists public.mission_time_entries (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  mission_id uuid references public.other_missions(id) on delete set null,
  user_id text not null references public.team(id) on delete restrict,
  work_date date not null default current_date,
  minutes integer not null check (minutes > 0 and minutes <= 1440),
  activite text not null default 'autre'
    check (activite in ('social','juridique','documents','production','revision','fiscal','client','admin','autre')),
  facturable boolean not null default true,
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mission_time_entries_portfolio_idx on public.mission_time_entries(portefeuille_id);
create index if not exists mission_time_entries_client_idx on public.mission_time_entries(client_id);
create index if not exists mission_time_entries_mission_idx on public.mission_time_entries(mission_id);
create index if not exists mission_time_entries_user_date_idx on public.mission_time_entries(user_id, work_date);
create index if not exists mission_time_entries_date_idx on public.mission_time_entries(work_date);

-- ---------------------------------------------------------------------------
-- 4. Anomalies déclarées manuellement (les retards sont calculés automatiquement par l'application)
-- ---------------------------------------------------------------------------
create table if not exists public.mission_anomalies (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  type text not null default 'autre'
    check (type in ('oubli','blocage','erreur','client_injoignable','document_manquant','litige','autre')),
  gravite text not null default 'important' check (gravite in ('info','important','critique')),
  titre text not null,
  description text,
  responsable_id text references public.team(id) on delete set null,
  echeance date,
  statut text not null default 'ouverte' check (statut in ('ouverte','en_traitement','resolue')),
  resolution text,
  date_resolution date,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mission_anomalies_resolution_check check (statut <> 'resolue' or date_resolution is not null)
);

create index if not exists mission_anomalies_portfolio_idx on public.mission_anomalies(portefeuille_id);
create index if not exists mission_anomalies_client_idx on public.mission_anomalies(client_id);
create index if not exists mission_anomalies_statut_idx on public.mission_anomalies(statut);

-- ---------------------------------------------------------------------------
-- Triggers updated_at
-- ---------------------------------------------------------------------------
drop trigger if exists other_missions_updated_at_trigger on public.other_missions;
create trigger other_missions_updated_at_trigger before update on public.other_missions
for each row execute function public.novacab_touch_updated_at();

drop trigger if exists mission_documents_updated_at_trigger on public.mission_documents;
create trigger mission_documents_updated_at_trigger before update on public.mission_documents
for each row execute function public.novacab_touch_updated_at();

drop trigger if exists mission_time_entries_updated_at_trigger on public.mission_time_entries;
create trigger mission_time_entries_updated_at_trigger before update on public.mission_time_entries
for each row execute function public.novacab_touch_updated_at();

drop trigger if exists mission_anomalies_updated_at_trigger on public.mission_anomalies;
create trigger mission_anomalies_updated_at_trigger before update on public.mission_anomalies
for each row execute function public.novacab_touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS : accès limité aux clients accessibles du portefeuille (même règle que Bilans & Liasses)
-- ---------------------------------------------------------------------------
alter table public.other_missions enable row level security;
alter table public.mission_documents enable row level security;
alter table public.mission_time_entries enable row level security;
alter table public.mission_anomalies enable row level security;

-- other_missions
drop policy if exists other_missions_select on public.other_missions;
create policy other_missions_select on public.other_missions for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists other_missions_insert on public.other_missions;
create policy other_missions_insert on public.other_missions for insert to authenticated
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists other_missions_update on public.other_missions;
create policy other_missions_update on public.other_missions for update to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists other_missions_delete on public.other_missions;
create policy other_missions_delete on public.other_missions for delete to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

-- mission_documents
drop policy if exists mission_documents_select on public.mission_documents;
create policy mission_documents_select on public.mission_documents for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_documents_insert on public.mission_documents;
create policy mission_documents_insert on public.mission_documents for insert to authenticated
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_documents_update on public.mission_documents;
create policy mission_documents_update on public.mission_documents for update to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_documents_delete on public.mission_documents;
create policy mission_documents_delete on public.mission_documents for delete to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

-- mission_time_entries : lecture par les membres du dossier ; modification / suppression par l'auteur de la saisie
drop policy if exists mission_time_entries_select on public.mission_time_entries;
create policy mission_time_entries_select on public.mission_time_entries for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_time_entries_insert on public.mission_time_entries;
create policy mission_time_entries_insert on public.mission_time_entries for insert to authenticated
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_time_entries_update on public.mission_time_entries;
create policy mission_time_entries_update on public.mission_time_entries for update to authenticated
using (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_time_entries_delete on public.mission_time_entries;
create policy mission_time_entries_delete on public.mission_time_entries for delete to authenticated
using (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));

-- mission_anomalies
drop policy if exists mission_anomalies_select on public.mission_anomalies;
create policy mission_anomalies_select on public.mission_anomalies for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_anomalies_insert on public.mission_anomalies;
create policy mission_anomalies_insert on public.mission_anomalies for insert to authenticated
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_anomalies_update on public.mission_anomalies;
create policy mission_anomalies_update on public.mission_anomalies for update to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists mission_anomalies_delete on public.mission_anomalies;
create policy mission_anomalies_delete on public.mission_anomalies for delete to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

grant select, insert, update, delete on public.other_missions to authenticated;
grant select, insert, update, delete on public.mission_documents to authenticated;
grant select, insert, update, delete on public.mission_time_entries to authenticated;
grant select, insert, update, delete on public.mission_anomalies to authenticated;

notify pgrst, 'reload schema';
