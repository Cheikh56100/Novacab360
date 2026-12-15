-- Novacab Compta — DOSSIERS À SUIVRE
-- Points de vigilance par dossier (contrôles, LCB-FT, paiement, relation client, conformité...),
-- plans de régularisation, honoraires et profil client.
-- Principe : Novacab SUIT, ORGANISE, MESURE et ALERTE. Il ne réalise pas les prestations métiers.
-- Prérequis : public.clients, public.team (auth_user_id, role, roles, statut, portefeuille_id),
--             public.pilotage_can_access_client_id(text, text), public.novacab_touch_updated_at().
-- À exécuter une seule fois dans Supabase SQL Editor (préproduction d'abord). Rejouable.

create or replace function public.novacab_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 0. Droit de voir les points « restreints » (LCB-FT notamment)
--    Associés, direction, experts, admins et référent LCB-FT uniquement.
--    Un collaborateur de l'équipe dossier ne voit PAS ces points (obligation de non-divulgation).
-- ---------------------------------------------------------------------------
create or replace function public.novacab_follow_can_see_restricted(p_portefeuille_id text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.team t
    where t.auth_user_id = auth.uid()
      and t.portefeuille_id::text = p_portefeuille_id
      and lower(coalesce(t.statut, 'actif')) = 'actif'
      and (
        lower(regexp_replace(trim(coalesce(t.role::text,'')), '[ -]+', '_', 'g')) in
          ('admin','super_admin','expert','associe','associé','direction','directeur','referent_lcb','referent_lcb_ft','referent_lcbft','lcb_ft')
        or exists (
          select 1
          from jsonb_array_elements_text(
            case when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles) else '[]'::jsonb end
          ) r(role_name)
          where lower(regexp_replace(trim(r.role_name), '[ -]+', '_', 'g')) in
            ('admin','super_admin','expert','associe','associé','direction','directeur','referent_lcb','referent_lcb_ft','referent_lcbft','lcb_ft')
        )
      )
  );
$$;
revoke all on function public.novacab_follow_can_see_restricted(text) from public, anon;
grant execute on function public.novacab_follow_can_see_restricted(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 1. Points de vigilance
-- ---------------------------------------------------------------------------
create table if not exists public.dossier_flags (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  categorie text not null
    check (categorie in ('controle_fiscal','controle_social','controle_autre','lcb_ft','paiement','relation_client','production','juridique','continuite','deontologie','autre')),
  gravite text not null default 'vigilance'
    check (gravite in ('info','vigilance','elevee','critique')),
  titre text not null,
  description text,
  statut text not null default 'ouvert'
    check (statut in ('ouvert','plan_en_cours','surveille','regularise','clos')),
  origine text not null default 'manuel' check (origine in ('manuel','auto')),
  source_key text,
  confidentialite text not null default 'equipe' check (confidentialite in ('equipe','restreint')),
  responsable_id text references public.team(id) on delete set null,
  echeance date,
  date_regularisation date,
  resolution text,
  historique jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- le LCB-FT est toujours restreint, garanti côté base
  constraint dossier_flags_lcb_restreint_check check (categorie <> 'lcb_ft' or confidentialite = 'restreint'),
  constraint dossier_flags_regul_check check (statut not in ('regularise','clos') or date_regularisation is not null)
);
create index if not exists dossier_flags_portfolio_idx on public.dossier_flags(portefeuille_id);
create index if not exists dossier_flags_client_idx on public.dossier_flags(client_id);
create index if not exists dossier_flags_statut_idx on public.dossier_flags(statut, gravite);
create index if not exists dossier_flags_echeance_idx on public.dossier_flags(echeance);
-- un seul point automatique ouvert par signal et par dossier
create unique index if not exists dossier_flags_source_unique
  on public.dossier_flags(client_id, source_key)
  where source_key is not null and statut not in ('regularise','clos');

-- ---------------------------------------------------------------------------
-- 2. Plan de régularisation : étapes rattachées à un point
-- ---------------------------------------------------------------------------
create table if not exists public.dossier_flag_actions (
  id uuid primary key default gen_random_uuid(),
  flag_id uuid not null references public.dossier_flags(id) on delete cascade,
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  ordre integer not null default 0,
  libelle text not null,
  responsable_id text references public.team(id) on delete set null,
  echeance date,
  statut text not null default 'a_faire' check (statut in ('a_faire','en_cours','fait','abandonne')),
  date_fait date,
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dossier_flag_actions_fait_check check (statut <> 'fait' or date_fait is not null)
);
create index if not exists dossier_flag_actions_flag_idx on public.dossier_flag_actions(flag_id);
create index if not exists dossier_flag_actions_client_idx on public.dossier_flag_actions(client_id);

-- ---------------------------------------------------------------------------
-- 3. Honoraires du cabinet (le client paie-t-il ?)
-- ---------------------------------------------------------------------------
create table if not exists public.fee_invoices (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  reference text not null,
  libelle text,
  date_emission date not null default current_date,
  date_echeance date not null,
  montant_ttc numeric(14,2) not null check (montant_ttc >= 0),
  montant_regle numeric(14,2) not null default 0 check (montant_regle >= 0),
  date_dernier_reglement date,
  nb_relances integer not null default 0 check (nb_relances >= 0),
  derniere_relance date,
  statut text not null default 'emise' check (statut in ('emise','litige','irrecouvrable','annulee')),
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_invoices_echeance_check check (date_echeance >= date_emission)
);
create index if not exists fee_invoices_portfolio_idx on public.fee_invoices(portefeuille_id);
create index if not exists fee_invoices_client_idx on public.fee_invoices(client_id);
create index if not exists fee_invoices_echeance_idx on public.fee_invoices(date_echeance);

-- ---------------------------------------------------------------------------
-- 4. Profil du client : appréciations saisies par le cabinet (complètent les calculs automatiques)
-- ---------------------------------------------------------------------------
create table if not exists public.dossier_client_profile (
  client_id text primary key references public.clients(id) on delete cascade,
  portefeuille_id text,
  complexite text check (complexite is null or complexite in ('simple','moyenne','complexe')),
  cooperation text check (cooperation is null or cooperation in ('reactif','a_relancer','difficile')),
  notes text,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. Journal d'accès aux points restreints (alimenté par l'application ; à compléter par un journal serveur
--    si une exigence d'audit réglementaire forte s'applique)
-- ---------------------------------------------------------------------------
create table if not exists public.dossier_flag_access_log (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text,
  flag_id uuid,
  actor_id uuid not null default auth.uid(),
  action text not null check (action in ('consultation','creation','modification','suppression')),
  created_at timestamptz not null default now()
);
create index if not exists dossier_flag_access_log_flag_idx on public.dossier_flag_access_log(flag_id);

-- ---------------------------------------------------------------------------
-- Triggers updated_at
-- ---------------------------------------------------------------------------
drop trigger if exists dossier_flags_updated_at_trigger on public.dossier_flags;
create trigger dossier_flags_updated_at_trigger before update on public.dossier_flags
for each row execute function public.novacab_touch_updated_at();
drop trigger if exists dossier_flag_actions_updated_at_trigger on public.dossier_flag_actions;
create trigger dossier_flag_actions_updated_at_trigger before update on public.dossier_flag_actions
for each row execute function public.novacab_touch_updated_at();
drop trigger if exists fee_invoices_updated_at_trigger on public.fee_invoices;
create trigger fee_invoices_updated_at_trigger before update on public.fee_invoices
for each row execute function public.novacab_touch_updated_at();
drop trigger if exists dossier_client_profile_updated_at_trigger on public.dossier_client_profile;
create trigger dossier_client_profile_updated_at_trigger before update on public.dossier_client_profile
for each row execute function public.novacab_touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.dossier_flags enable row level security;
alter table public.dossier_flag_actions enable row level security;
alter table public.fee_invoices enable row level security;
alter table public.dossier_client_profile enable row level security;
alter table public.dossier_flag_access_log enable row level security;

-- Points : accès dossier ; points « restreints » visibles uniquement des profils habilités (ou de leur créateur)
drop policy if exists dossier_flags_select on public.dossier_flags;
create policy dossier_flags_select on public.dossier_flags for select to authenticated
using (
  public.pilotage_can_access_client_id(portefeuille_id, client_id)
  and (confidentialite = 'equipe' or created_by = auth.uid() or public.novacab_follow_can_see_restricted(portefeuille_id))
);
drop policy if exists dossier_flags_insert on public.dossier_flags;
create policy dossier_flags_insert on public.dossier_flags for insert to authenticated
with check (
  created_by = auth.uid()
  and public.pilotage_can_access_client_id(portefeuille_id, client_id)
  and (confidentialite = 'equipe' or public.novacab_follow_can_see_restricted(portefeuille_id))
);
drop policy if exists dossier_flags_update on public.dossier_flags;
create policy dossier_flags_update on public.dossier_flags for update to authenticated
using (
  public.pilotage_can_access_client_id(portefeuille_id, client_id)
  and (confidentialite = 'equipe' or created_by = auth.uid() or public.novacab_follow_can_see_restricted(portefeuille_id))
)
with check (
  public.pilotage_can_access_client_id(portefeuille_id, client_id)
  and (confidentialite = 'equipe' or public.novacab_follow_can_see_restricted(portefeuille_id))
);
drop policy if exists dossier_flags_delete on public.dossier_flags;
create policy dossier_flags_delete on public.dossier_flags for delete to authenticated
using (
  public.pilotage_can_access_client_id(portefeuille_id, client_id)
  and (confidentialite = 'equipe' or public.novacab_follow_can_see_restricted(portefeuille_id))
);

-- Étapes de plan : visibles si le point parent est visible (la sous-requête applique la RLS de dossier_flags)
drop policy if exists dossier_flag_actions_select on public.dossier_flag_actions;
create policy dossier_flag_actions_select on public.dossier_flag_actions for select to authenticated
using (exists (select 1 from public.dossier_flags f where f.id = flag_id));
drop policy if exists dossier_flag_actions_insert on public.dossier_flag_actions;
create policy dossier_flag_actions_insert on public.dossier_flag_actions for insert to authenticated
with check (created_by = auth.uid() and exists (select 1 from public.dossier_flags f where f.id = flag_id));
drop policy if exists dossier_flag_actions_update on public.dossier_flag_actions;
create policy dossier_flag_actions_update on public.dossier_flag_actions for update to authenticated
using (exists (select 1 from public.dossier_flags f where f.id = flag_id))
with check (exists (select 1 from public.dossier_flags f where f.id = flag_id));
drop policy if exists dossier_flag_actions_delete on public.dossier_flag_actions;
create policy dossier_flag_actions_delete on public.dossier_flag_actions for delete to authenticated
using (exists (select 1 from public.dossier_flags f where f.id = flag_id));

-- Honoraires : accès dossier
drop policy if exists fee_invoices_select on public.fee_invoices;
create policy fee_invoices_select on public.fee_invoices for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists fee_invoices_insert on public.fee_invoices;
create policy fee_invoices_insert on public.fee_invoices for insert to authenticated
with check (created_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists fee_invoices_update on public.fee_invoices;
create policy fee_invoices_update on public.fee_invoices for update to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists fee_invoices_delete on public.fee_invoices;
create policy fee_invoices_delete on public.fee_invoices for delete to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

-- Profil client : accès dossier
drop policy if exists dossier_client_profile_select on public.dossier_client_profile;
create policy dossier_client_profile_select on public.dossier_client_profile for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists dossier_client_profile_insert on public.dossier_client_profile;
create policy dossier_client_profile_insert on public.dossier_client_profile for insert to authenticated
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists dossier_client_profile_update on public.dossier_client_profile;
create policy dossier_client_profile_update on public.dossier_client_profile for update to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));

-- Journal : insertion par l'utilisateur pour lui-même ; lecture réservée aux profils habilités
drop policy if exists dossier_flag_access_log_insert on public.dossier_flag_access_log;
create policy dossier_flag_access_log_insert on public.dossier_flag_access_log for insert to authenticated
with check (actor_id = auth.uid());
drop policy if exists dossier_flag_access_log_select on public.dossier_flag_access_log;
create policy dossier_flag_access_log_select on public.dossier_flag_access_log for select to authenticated
using (public.novacab_follow_can_see_restricted(portefeuille_id));

grant select, insert, update, delete on public.dossier_flags to authenticated;
grant select, insert, update, delete on public.dossier_flag_actions to authenticated;
grant select, insert, update, delete on public.fee_invoices to authenticated;
grant select, insert, update on public.dossier_client_profile to authenticated;
grant select, insert on public.dossier_flag_access_log to authenticated;

notify pgrst, 'reload schema';
