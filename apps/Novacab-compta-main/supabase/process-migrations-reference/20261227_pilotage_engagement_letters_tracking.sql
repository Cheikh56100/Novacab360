-- Novacab Process 0.6.83 — Suivi des lettres de mission (sans rédaction ni chiffrage).
-- Les lettres de mission et devis sont désormais produits dans le logiciel du cabinet ;
-- Novacab Process ne conserve que l'état d'avancement par type de lettre :
--   envoyée au client ? signée par le client ? signée par l'expert ?
-- À appliquer après 20261223_pilotage_client_opening_scope_fix.sql.
-- Aucune table existante n'est supprimée ni modifiée (missions, ldm_*, pricing_items restent en base).

create table if not exists public.pilotage_engagement_letters (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text,
  prospect_id uuid references public.ldm_prospects(id) on delete cascade,
  letter_type text not null check (letter_type in (
    'comptabilite','facturation_electronique','prestations_exceptionnelles','social_paie','juridique','autre')),
  label text,
  sent boolean not null default false,
  sent_at date,
  client_signed boolean not null default false,
  client_signed_at date,
  expert_signed boolean not null default false,
  expert_signed_at date,
  notes text,
  history jsonb not null default '[]'::jsonb,
  created_by_user_id uuid not null default auth.uid(),
  updated_by_user_id uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint engagement_letters_owner_chk check (client_id is not null or prospect_id is not null),
  -- Le client ne peut signer qu'une lettre qui lui a été envoyée (l'expert peut signer avant l'envoi).
  constraint engagement_letters_client_signed_requires_sent_chk check (not client_signed or sent),
  constraint engagement_letters_label_chk check (
    letter_type not in ('prestations_exceptionnelles','autre') or nullif(trim(coalesce(label,'')),'') is not null)
);

-- Une seule lettre par type « standard » et par client / prospect ; les prestations exceptionnelles peuvent être multiples.
create unique index if not exists pilotage_engagement_letters_unique_standard_uidx
  on public.pilotage_engagement_letters (portefeuille_id, coalesce(client_id, 'p:' || prospect_id::text), letter_type)
  where letter_type in ('comptabilite','facturation_electronique','social_paie','juridique');
create index if not exists pilotage_engagement_letters_client_idx on public.pilotage_engagement_letters (portefeuille_id, client_id);
create index if not exists pilotage_engagement_letters_prospect_idx on public.pilotage_engagement_letters (prospect_id);

-- Historique léger : chaque changement d'état (envoi, signature) est horodaté avec son auteur.
create or replace function public.pilotage_engagement_letters_track()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_events jsonb := '[]'::jsonb;
begin
  new.updated_at := now();
  new.updated_by_user_id := auth.uid();
  if tg_op = 'INSERT' then
    v_events := jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'event','created'));
  else
    if new.sent is distinct from old.sent then
      v_events := v_events || jsonb_build_object('at',now(),'by',auth.uid(),'event',case when new.sent then 'sent' else 'sent_cancelled' end);
    end if;
    if new.client_signed is distinct from old.client_signed then
      v_events := v_events || jsonb_build_object('at',now(),'by',auth.uid(),'event',case when new.client_signed then 'client_signed' else 'client_signed_cancelled' end);
    end if;
    if new.expert_signed is distinct from old.expert_signed then
      v_events := v_events || jsonb_build_object('at',now(),'by',auth.uid(),'event',case when new.expert_signed then 'expert_signed' else 'expert_signed_cancelled' end);
    end if;
  end if;
  if jsonb_array_length(v_events) > 0 then
    new.history := coalesce(case when tg_op = 'INSERT' then '[]'::jsonb else old.history end,'[]'::jsonb) || v_events;
  end if;
  return new;
end;
$$;
drop trigger if exists pilotage_engagement_letters_track_trg on public.pilotage_engagement_letters;
create trigger pilotage_engagement_letters_track_trg
  before insert or update on public.pilotage_engagement_letters
  for each row execute function public.pilotage_engagement_letters_track();

-- Rattachement automatique : quand le dossier Novacab est créé depuis le prospect,
-- les lettres suivies sur le prospect sont rattachées au nouveau client.
create or replace function public.pilotage_engagement_letters_attach_client()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.converted_client_id is not null and new.converted_client_id is distinct from old.converted_client_id then
    update public.pilotage_engagement_letters
       set client_id = new.converted_client_id
     where prospect_id = new.id and client_id is null;
  end if;
  return new;
end;
$$;
drop trigger if exists pilotage_engagement_letters_attach_client_trg on public.ldm_prospects;
create trigger pilotage_engagement_letters_attach_client_trg
  after update of converted_client_id on public.ldm_prospects
  for each row execute function public.pilotage_engagement_letters_attach_client();

alter table public.pilotage_engagement_letters enable row level security;
drop policy if exists pilotage_engagement_letters_read on public.pilotage_engagement_letters;
drop policy if exists pilotage_engagement_letters_insert on public.pilotage_engagement_letters;
drop policy if exists pilotage_engagement_letters_update on public.pilotage_engagement_letters;
drop policy if exists pilotage_engagement_letters_delete on public.pilotage_engagement_letters;

create policy pilotage_engagement_letters_read on public.pilotage_engagement_letters for select to authenticated
  using (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_engagement_letters.portefeuille_id));

create policy pilotage_engagement_letters_insert on public.pilotage_engagement_letters for insert to authenticated
  with check (
    created_by_user_id = auth.uid()
    and (public.is_super_admin() or exists(select 1 from public.team t
      where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
        and t.portefeuille_id = pilotage_engagement_letters.portefeuille_id))
    and (client_id is null or exists(select 1 from public.clients c
      where c.id::text = pilotage_engagement_letters.client_id and c.portefeuille_id::text = pilotage_engagement_letters.portefeuille_id))
    and (prospect_id is null or exists(select 1 from public.ldm_prospects p
      where p.id = pilotage_engagement_letters.prospect_id and p.portefeuille_id = pilotage_engagement_letters.portefeuille_id)));

create policy pilotage_engagement_letters_update on public.pilotage_engagement_letters for update to authenticated
  using (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_engagement_letters.portefeuille_id))
  with check (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_engagement_letters.portefeuille_id));

create policy pilotage_engagement_letters_delete on public.pilotage_engagement_letters for delete to authenticated
  using (public.is_super_admin() or exists(select 1 from public.team t
    where t.auth_user_id = auth.uid() and coalesce(t.statut,'actif') = 'actif'
      and t.portefeuille_id = pilotage_engagement_letters.portefeuille_id));

grant select, insert, update, delete on public.pilotage_engagement_letters to authenticated;
