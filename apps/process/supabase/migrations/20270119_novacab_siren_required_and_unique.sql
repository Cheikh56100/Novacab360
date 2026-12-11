-- NOVACAB — SIREN obligatoire et anti-doublon par portefeuille
-- Migration commune à Novacab Compta et Novacab Process.
-- À exécuter UNE SEULE FOIS sur le projet Supabase partagé, après contrôle des doublons historiques.
-- Les dossiers existants ne sont ni modifiés ni supprimés.

begin;

-- Recherche normalisée utilisée par les deux interfaces pour afficher un message explicite.
drop function if exists public.pilotage_find_client_by_siren(text, text);

create function public.pilotage_find_client_by_siren(
  p_portefeuille_id text,
  p_siren text
)
returns table(client_id text, client_name text, siren text)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_siren text := regexp_replace(coalesce(p_siren, ''), '[^0-9]', '', 'g');
  v_portefeuille_id text := coalesce(p_portefeuille_id, public.pilotage_my_portefeuille());
begin
  if auth.uid() is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;
  if length(v_siren) <> 9 then
    raise exception 'Le SIREN doit comporter exactement 9 chiffres';
  end if;
  if v_portefeuille_id is null then
    raise exception 'Portefeuille introuvable pour contrôler le SIREN';
  end if;
  if not public.is_super_admin()
     and v_portefeuille_id is distinct from public.pilotage_my_portefeuille() then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;

  return query
  select c.id::text,
         coalesce(nullif(c.data->>'nom',''), nullif(c.data->>'raisonSociale',''), 'Dossier sans nom'),
         regexp_replace(coalesce(c.data->>'siren',''), '[^0-9]', '', 'g')
    from public.clients c
   where c.portefeuille_id::text = v_portefeuille_id
     and regexp_replace(coalesce(c.data->>'siren',''), '[^0-9]', '', 'g') = v_siren
   order by c.id::text
   limit 1;
end;
$$;

revoke all on function public.pilotage_find_client_by_siren(text,text) from public, anon;
grant execute on function public.pilotage_find_client_by_siren(text,text) to authenticated;

-- Garde-fou définitif au niveau de la table : couvre les deux logiciels et les créations
-- qui ne passeraient pas par le formulaire. Le verrou transactionnel protège aussi les
-- créations simultanées du même SIREN dans un même portefeuille.
create or replace function public.enforce_client_siren_uniqueness()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_siren text;
  v_existing_id text;
  v_existing_name text;
  v_check boolean := false;
begin
  v_siren := regexp_replace(coalesce(new.data->>'siren',''), '[^0-9]', '', 'g');

  if tg_op = 'INSERT' then
    v_check := true;
  elsif tg_op = 'UPDATE' then
    v_check := (v_siren is distinct from regexp_replace(coalesce(old.data->>'siren',''), '[^0-9]', '', 'g'))
      or new.portefeuille_id is distinct from old.portefeuille_id;
  end if;

  -- Les anciennes fiches sans SIREN restent éditables tant que leur SIREN/portefeuille
  -- n'est pas modifié. Toute nouvelle fiche doit obligatoirement en porter un.
  if not v_check then
    return new;
  end if;
  if length(v_siren) <> 9 then
    raise exception 'Création impossible : le SIREN est obligatoire et doit comporter exactement 9 chiffres.'
      using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(coalesce(new.portefeuille_id::text, '<NULL>') || ':' || v_siren, 0)
  );

  select c.id::text,
         coalesce(nullif(c.data->>'nom',''), nullif(c.data->>'raisonSociale',''), 'Dossier sans nom')
    into v_existing_id, v_existing_name
    from public.clients c
   where c.portefeuille_id is not distinct from new.portefeuille_id
     and regexp_replace(coalesce(c.data->>'siren',''), '[^0-9]', '', 'g') = v_siren
     and c.id::text is distinct from new.id::text
   order by c.id::text
   limit 1;

  if v_existing_id is not null then
    raise exception 'Un dossier existe déjà dans ce portefeuille pour le SIREN % : % (identifiant %). Création bloquée.',
      v_siren, v_existing_name, v_existing_id
      using errcode = '23505';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_client_siren_uniqueness() from public, anon, authenticated;
drop trigger if exists trg_clients_siren_required_unique on public.clients;
create trigger trg_clients_siren_required_unique
before insert or update of data, portefeuille_id on public.clients
for each row execute function public.enforce_client_siren_uniqueness();

commit;
