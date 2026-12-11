-- Novacab Process v0.6.64 — ouverture interne et création transactionnelle dans Novacab
-- A exécuter uniquement après vérification de la version et sauvegarde habituelle.
-- La fonction crée une fiche native public.clients après validation interne.
-- Aucune lettre signée ni validation LCB-FT n'est exigée.

begin;

-- Informations d'identification et de création nécessaires au format natif Novacab.
alter table public.ldm_prospects
  add column if not exists address text,
  add column if not exists postal_code text,
  add column if not exists city text,
  add column if not exists siren text,
  add column if not exists siret text,
  add column if not exists company_creation_date date,
  add column if not exists first_fiscal_year_end date,
  add column if not exists first_fiscal_year_type text not null default 'court_31_12',
  add column if not exists software text not null default 'MYUNISOFT',
  add column if not exists team_assignment jsonb not null default '{}'::jsonb,
  add column if not exists opening_status text not null default 'not_requested',
  add column if not exists opening_requested_by_user_id uuid,
  add column if not exists opening_requested_at timestamptz,
  add column if not exists opening_decided_by_user_id uuid,
  add column if not exists opening_decided_at timestamptz,
  add column if not exists opening_note text;

alter table public.ldm_prospects
  drop constraint if exists ldm_prospects_first_fiscal_year_type_check,
  add constraint ldm_prospects_first_fiscal_year_type_check
    check (first_fiscal_year_type in ('court_31_12','long_personnalise')),
  drop constraint if exists ldm_prospects_opening_status_check,
  add constraint ldm_prospects_opening_status_check
    check (opening_status in ('not_requested','pending','rejected','created'));

-- Une fiche Process ne peut être liée qu'à un seul dossier Novacab, et inversement.
create unique index if not exists ldm_prospects_converted_client_uidx
  on public.ldm_prospects(converted_client_id)
  where converted_client_id is not null;
create unique index if not exists clients_novacab_process_prospect_uidx
  on public.clients ((data->>'novacabProcessProspectId'))
  where data ? 'novacabProcessProspectId';

-- Le super-administrateur global peut consulter et modifier les prospects de tous les portefeuilles.
drop policy if exists ldm_prospects_read on public.ldm_prospects;
create policy ldm_prospects_read on public.ldm_prospects for select to authenticated
  using (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille());
drop policy if exists ldm_prospects_insert on public.ldm_prospects;
create policy ldm_prospects_insert on public.ldm_prospects for insert to authenticated
  with check (
    created_by_user_id = auth.uid()
    and (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille())
  );
drop policy if exists ldm_prospects_update on public.ldm_prospects;
create policy ldm_prospects_update on public.ldm_prospects for update to authenticated
  using (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille())
  with check (public.is_super_admin() or portefeuille_id = public.pilotage_my_portefeuille());

-- Les champs de conversion et de décision ne sont pas modifiables directement par le navigateur.
revoke insert, update on public.ldm_prospects from authenticated;
grant insert (
  portefeuille_id, company_name, contact_name, email, phone, address, postal_code, city,
  siren, siret, activity, legal_form, revenue_band, sales_volume, purchase_volume,
  bank_pages, cash_volume, workforce, tax_regime, vat_regime, fiscal_year_start,
  fiscal_year_end, mission_start, answers, selections, pricing_options, quote_snapshot,
  status, notes, created_by_user_id, updated_at, company_creation_date,
  first_fiscal_year_end, first_fiscal_year_type, software, team_assignment
) on public.ldm_prospects to authenticated;
grant update (
  company_name, contact_name, email, phone, address, postal_code, city, siren, siret,
  activity, legal_form, revenue_band, sales_volume, purchase_volume, bank_pages,
  cash_volume, workforce, tax_regime, vat_regime, fiscal_year_start, fiscal_year_end,
  mission_start, answers, selections, pricing_options, quote_snapshot, status, notes,
  updated_at, company_creation_date, first_fiscal_year_end, first_fiscal_year_type,
  software, team_assignment
) on public.ldm_prospects to authenticated;

-- Liste les collaborateurs actifs du portefeuille du prospect. Aucun annuaire inter-portefeuilles.
create or replace function public.pilotage_list_opening_team(p_prospect_id uuid)
returns table(id text, nom text, role text, roles text[])
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor public.team%rowtype;
  v_portefeuille text;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  select * into v_actor from public.team
   where auth_user_id = auth.uid() and coalesce(statut,'actif') = 'actif'
   order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode = '42501'; end if;
  select portefeuille_id into v_portefeuille from public.ldm_prospects where id = p_prospect_id;
  if not found then raise exception 'Prospect introuvable' using errcode = 'P0002'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_portefeuille then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;
  return query
    select t.id::text, t.nom, t.role, coalesce(t.roles, array[]::text[])
      from public.team t
     where t.portefeuille_id = v_portefeuille
       and coalesce(t.statut,'actif') = 'actif'
     order by t.nom;
end;
$$;

-- Le super-administrateur global peut choisir le portefeuille de destination d'un prospect.
create or replace function public.pilotage_list_opening_portfolios()
returns table(id text, nom text)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not public.is_super_admin() then
    raise exception 'Réservé au super-administrateur' using errcode = '42501';
  end if;
  return query select p.id::text, p.nom from public.portefeuilles p order by p.nom;
end;
$$;

-- Demande d'ouverture : tout membre actif du portefeuille peut la soumettre.
create or replace function public.pilotage_request_client_opening(p_prospect_id uuid, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor public.team%rowtype;
  v_prospect public.ldm_prospects%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  select * into v_actor from public.team
   where auth_user_id = auth.uid() and coalesce(statut,'actif') = 'actif'
   order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode = '42501'; end if;
  select * into v_prospect from public.ldm_prospects where id = p_prospect_id for update;
  if not found then raise exception 'Prospect introuvable' using errcode = 'P0002'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_prospect.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;
  if v_prospect.converted_client_id is not null or v_prospect.opening_status = 'created' then
    return jsonb_build_object('status','created','client_id',v_prospect.converted_client_id,'already_created',true);
  end if;
  if v_prospect.opening_status = 'pending' then
    return jsonb_build_object('status','pending','already_pending',true);
  end if;
  update public.ldm_prospects
     set opening_status = 'pending',
         opening_requested_by_user_id = auth.uid(),
         opening_requested_at = now(),
         opening_decided_by_user_id = null,
         opening_decided_at = null,
         opening_note = nullif(left(trim(coalesce(p_note,'')),2000),''),
         updated_at = now()
   where id = p_prospect_id;
  return jsonb_build_object('status','pending','already_pending',false);
end;
$$;

-- Refus d'ouverture par un approbateur autorisé. Le statut commercial du prospect n'est pas modifié.
create or replace function public.pilotage_reject_client_opening(p_prospect_id uuid, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor public.team%rowtype;
  v_prospect public.ldm_prospects%rowtype;
  v_allowed text[];
  v_roles text[];
  v_allow_self boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  select * into v_actor from public.team where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif' order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode = '42501'; end if;
  select * into v_prospect from public.ldm_prospects where id=p_prospect_id for update;
  if not found then raise exception 'Prospect introuvable' using errcode = 'P0002'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_prospect.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;
  select coalesce(s.approver_roles,array['expert','associe','admin','super_admin']::text[]), coalesce(s.allow_self_approval,false)
    into v_allowed,v_allow_self from public.ldm_settings s where s.portefeuille_id=v_prospect.portefeuille_id;
  if v_allowed is null then v_allowed := array['expert','associe','admin','super_admin']; end if;
  v_roles := array_remove(array[v_actor.role] || coalesce(v_actor.roles,array[]::text[]),null);
  if not public.is_super_admin() and not (v_roles && v_allowed) then raise exception 'Vous n’êtes pas habilité à décider de cette ouverture' using errcode = '42501'; end if;
  if v_prospect.created_by_user_id=auth.uid() and not coalesce(v_allow_self,false) then
    raise exception 'Vous ne pouvez pas décider de l’ouverture d’un prospect que vous avez créé (règle des quatre yeux)' using errcode = '42501';
  end if;
  if v_prospect.opening_status <> 'pending' then raise exception 'Aucune demande d’ouverture en attente'; end if;
  if coalesce(length(trim(p_note)),0) < 5 then raise exception 'Un motif de refus (5 caractères minimum) est obligatoire'; end if;
  update public.ldm_prospects set opening_status='rejected', opening_decided_by_user_id=auth.uid(), opening_decided_at=now(), opening_note=left(trim(p_note),2000), updated_at=now() where id=p_prospect_id;
  return jsonb_build_object('status','rejected');
end;
$$;

-- Approbation + création du dossier dans une seule transaction. Appel idempotent.
create or replace function public.pilotage_create_client_from_prospect(p_prospect_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor public.team%rowtype;
  v_prospect public.ldm_prospects%rowtype;
  v_allowed text[];
  v_roles text[];
  v_allow_self boolean := false;
  v_assignment jsonb;
  v_expert_id text;
  v_chef_id text;
  v_collab_id text;
  v_assistant_id text;
  v_expert_name text := '';
  v_chef_name text := '';
  v_collab_name text := '';
  v_assistant_name text := '';
  v_client_id text;
  v_existing_id text;
  v_data jsonb;
  v_year text := extract(year from now())::int::text;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  select * into v_actor from public.team
   where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif'
   order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode = '42501'; end if;
  select * into v_prospect from public.ldm_prospects where id=p_prospect_id for update;
  if not found then raise exception 'Prospect introuvable' using errcode = 'P0002'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_prospect.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;

  -- Reprise idempotente après une réponse réseau perdue.
  if v_prospect.converted_client_id is not null then
    if exists(select 1 from public.clients c where c.id=v_prospect.converted_client_id and c.portefeuille_id=v_prospect.portefeuille_id) then
      return jsonb_build_object('client_id',v_prospect.converted_client_id,'already_created',true);
    end if;
    raise exception 'Le prospect référence un dossier Novacab introuvable ; réconciliation manuelle nécessaire';
  end if;
  select c.id into v_existing_id from public.clients c
   where c.portefeuille_id=v_prospect.portefeuille_id
     and c.data->>'novacabProcessProspectId'=v_prospect.id::text
   limit 1;
  if v_existing_id is not null then
    update public.ldm_prospects set converted_client_id=v_existing_id, opening_status='created', opening_decided_by_user_id=coalesce(opening_decided_by_user_id,auth.uid()), opening_decided_at=coalesce(opening_decided_at,now()), updated_at=now() where id=p_prospect_id;
    return jsonb_build_object('client_id',v_existing_id,'already_created',true);
  end if;

  if v_prospect.opening_status <> 'pending' then raise exception 'Une demande d’ouverture doit d’abord être soumise'; end if;
  select coalesce(s.approver_roles,array['expert','associe','admin','super_admin']::text[]), coalesce(s.allow_self_approval,false)
    into v_allowed,v_allow_self from public.ldm_settings s where s.portefeuille_id=v_prospect.portefeuille_id;
  if v_allowed is null then v_allowed := array['expert','associe','admin','super_admin']; end if;
  v_roles := array_remove(array[v_actor.role] || coalesce(v_actor.roles,array[]::text[]),null);
  if not public.is_super_admin() and not (v_roles && v_allowed) then raise exception 'Vous n’êtes pas habilité à approuver cette ouverture' using errcode = '42501'; end if;
  if v_prospect.created_by_user_id=auth.uid() and not coalesce(v_allow_self,false) then
    raise exception 'Vous ne pouvez pas approuver l’ouverture d’un prospect que vous avez créé (règle des quatre yeux)' using errcode = '42501';
  end if;

  if nullif(trim(v_prospect.company_name),'') is null then raise exception 'La dénomination du client est obligatoire'; end if;
  if v_prospect.company_creation_date is null then raise exception 'La date de création de la société est obligatoire'; end if;
  if v_prospect.first_fiscal_year_end is null then raise exception 'La date de clôture du premier exercice est obligatoire'; end if;
  if v_prospect.first_fiscal_year_end < v_prospect.company_creation_date then raise exception 'La clôture du premier exercice ne peut précéder la création de la société'; end if;
  if v_prospect.first_fiscal_year_type='court_31_12'
     and v_prospect.first_fiscal_year_end <> make_date(extract(year from v_prospect.company_creation_date)::int,12,31) then
    raise exception 'Pour un premier exercice court, la clôture doit être le 31/12 de l’année de création';
  end if;

  v_assignment := coalesce(v_prospect.team_assignment,'{}'::jsonb);
  v_expert_id := nullif(v_assignment->>'expertId','');
  v_chef_id := nullif(v_assignment->>'chefMissionId','');
  v_collab_id := nullif(v_assignment->>'collaborateurId','');
  v_assistant_id := nullif(v_assignment->>'collaborateurAssistantId','');
  if v_collab_id is null then raise exception 'Affectez un collaborateur comptable avant de créer le dossier'; end if;

  if v_expert_id is not null then
    select t.nom into v_expert_name from public.team t where t.id=v_expert_id and t.portefeuille_id=v_prospect.portefeuille_id and coalesce(t.statut,'actif')='actif' and (t.role='expert' or 'expert'=any(coalesce(t.roles,array[]::text[])));
    if not found then raise exception 'L’expert sélectionné n’est pas actif dans ce portefeuille'; end if;
  end if;
  if v_chef_id is not null then
    select t.nom into v_chef_name from public.team t where t.id=v_chef_id and t.portefeuille_id=v_prospect.portefeuille_id and coalesce(t.statut,'actif')='actif' and (t.role='chef_mission' or 'chef_mission'=any(coalesce(t.roles,array[]::text[])));
    if not found then raise exception 'Le chef de mission sélectionné n’est pas actif dans ce portefeuille'; end if;
  end if;
  select t.nom into v_collab_name from public.team t where t.id=v_collab_id and t.portefeuille_id=v_prospect.portefeuille_id and coalesce(t.statut,'actif')='actif' and (t.role='collaborateur' or 'collaborateur'=any(coalesce(t.roles,array[]::text[])));
  if not found then raise exception 'Le collaborateur sélectionné n’est pas actif dans ce portefeuille'; end if;
  if v_assistant_id is not null then
    select t.nom into v_assistant_name from public.team t where t.id=v_assistant_id and t.portefeuille_id=v_prospect.portefeuille_id and coalesce(t.statut,'actif')='actif' and (t.role='collaborateur_assistant' or 'collaborateur_assistant'=any(coalesce(t.roles,array[]::text[])));
    if not found then raise exception 'Le collaborateur assistant sélectionné n’est pas actif dans ce portefeuille'; end if;
  end if;

  v_client_id := 'c-' || gen_random_uuid()::text;
  v_data := jsonb_build_object(
    'nom',trim(v_prospect.company_name),
    'raisonSociale',trim(v_prospect.company_name),
    'siren',coalesce(v_prospect.siren,''),
    'siret',coalesce(v_prospect.siret,''),
    'logiciel',coalesce(nullif(v_prospect.software,''),'MYUNISOFT'),
    'dateCreation',to_char(v_prospect.company_creation_date,'YYYY-MM-DD'),
    'typePremierExercice',coalesce(v_prospect.first_fiscal_year_type,'court_31_12'),
    'dateCloture',to_char(v_prospect.first_fiscal_year_end,'YYYY-MM-DD'),
    'statutDossier','actif',
    'collab',v_collab_name,
    'collaborateur_id',v_collab_id,
    'expert',v_expert_name,
    'expert_id',coalesce(v_expert_id,''),
    'chefMission',v_chef_name,
    'chefMission_id',coalesce(v_chef_id,''),
    'directeurMission','',
    'directeurMission_id','',
    'collaborateurAssistant',v_assistant_name,
    'collaborateurAssistant_id',coalesce(v_assistant_id,''),
    'formeJuridique',coalesce(v_prospect.legal_form,''),
    'capital','',
    'activite',coalesce(v_prospect.activity,''),
    'tvaRegime',coalesce(v_prospect.vat_regime,''),
    'tvaMois','{}'::jsonb,
    'regimeHistory','[]'::jsonb,
    'ageAgoHistory','{}'::jsonb,
    'formeJuridiqueHistory','{}'::jsonb,
    'contact',jsonb_build_object(
      'telephone',coalesce(v_prospect.phone,''),
      'email',coalesce(v_prospect.email,''),
      'adresse',coalesce(v_prospect.address,''),
      'codePostal',coalesce(v_prospect.postal_code,''),
      'ville',coalesce(v_prospect.city,''),
      'contactNom',coalesce(v_prospect.contact_name,''),
      'contactFonction',''
    ),
    'facturationElectronique',jsonb_build_object(
      'mandatAutoriseCabinet',null,'plateformeChoisiePar','','plateforme','',
      'inscritAnnuaire',null,'annuaireDetails','','coutMiseEnPlace','',
      'acces',jsonb_build_object('url','','identifiant','','motDePasse','','notes','')
    ),
    'mission',jsonb_build_object(
      'KBIS',false,'Statuts',false,'CNI dirigeants',false,'CNI associés',false,
      'Notes entrée mission / Devizen',false,'Acceptation mission',false,
      'LM à jour',false,'LAB / Kanta / Devizen à jour',false,'Bouclage',false,'Fiche client',false
    ),
    'annualData',jsonb_build_object(v_year,jsonb_build_object(
      'dateCloture',to_char(v_prospect.first_fiscal_year_end,'YYYY-MM-DD'),
      'tvaMois','{}'::jsonb,'tvaControle','{}'::jsonb,'tvaDetails','{}'::jsonb,
      'tvaPaiements','{}'::jsonb,'is','{}'::jsonb,'cfe','{}'::jsonb,'bilan','{}'::jsonb,
      'revision',jsonb_build_object('banqueMois','{}'::jsonb,'cotisMois','{}'::jsonb),
      'social',jsonb_build_object('odMois','{}'::jsonb),
      'dossierAnnuelChecklist','{}'::jsonb,
      'pilotageSeuils',jsonb_build_object('caHT','','resultat','','tvaDue','')
    )),
    'annualActiveYear',extract(year from now())::int,
    '_version',1,
    'novacabProcessProspectId',v_prospect.id::text,
    'novacabProcessCreatedAt',now(),
    'novacabProcessCreatedBy',auth.uid()::text
  );

  insert into public.clients(id,data,portefeuille_id)
  values(v_client_id,v_data,v_prospect.portefeuille_id);

  update public.ldm_prospects
     set converted_client_id=v_client_id,
         opening_status='created',
         opening_decided_by_user_id=auth.uid(),
         opening_decided_at=now(),
         updated_at=now()
   where id=p_prospect_id;

  return jsonb_build_object('client_id',v_client_id,'already_created',false);
end;
$$;

revoke all on function public.pilotage_list_opening_team(uuid) from public, anon;
revoke all on function public.pilotage_list_opening_portfolios() from public, anon;
revoke all on function public.pilotage_request_client_opening(uuid,text) from public, anon;
revoke all on function public.pilotage_reject_client_opening(uuid,text) from public, anon;
revoke all on function public.pilotage_create_client_from_prospect(uuid) from public, anon;
grant execute on function public.pilotage_list_opening_team(uuid) to authenticated;
grant execute on function public.pilotage_list_opening_portfolios() to authenticated;
grant execute on function public.pilotage_request_client_opening(uuid,text) to authenticated;
grant execute on function public.pilotage_reject_client_opening(uuid,text) to authenticated;
grant execute on function public.pilotage_create_client_from_prospect(uuid) to authenticated;

commit;
