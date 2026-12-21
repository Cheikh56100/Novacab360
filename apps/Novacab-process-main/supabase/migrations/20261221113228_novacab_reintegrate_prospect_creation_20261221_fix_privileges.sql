-- NOVACAB 360 — réintégration du parcours prospects et création de clients.
-- Migration additive : réactive le référentiel, restaure les prospects historiques déjà convertis,
-- rétablit les RPCs sécurisées et synchronise le budget initial. Aucun dossier client existant n'est supprimé.
begin;
-- Le schéma retiré conserve le modèle complet et les six prospects historiques.
-- On le clone sans réactiver son ancienne exposition ; les accès sont redéfinis ci-dessous.
create table if not exists public.ldm_prospects
  (like retired_novacab_entree_mission.prospects including all);

alter table public.ldm_prospects
  alter column id set default gen_random_uuid(),
  alter column id set not null,
  alter column portefeuille_id set default public.pilotage_my_portefeuille(),
  alter column company_name set not null,
  alter column created_by_user_id set default auth.uid(),
  alter column created_by_user_id set not null,
  alter column created_at set default now(),
  alter column created_at set not null,
  alter column updated_at set default now(),
  alter column updated_at set not null,
  alter column status set default 'prospect',
  alter column first_fiscal_year_type set default 'court_31_12',
  alter column software set default 'MYUNISOFT',
  alter column team_assignment set default '{}'::jsonb,
  alter column answers set default '{}'::jsonb,
  alter column selections set default '[]'::jsonb,
  alter column pricing_options set default '{"coefficient":1,"coefficientNote":""}'::jsonb,
  alter column quote_snapshot set default '{}'::jsonb,
  alter column opening_status set default 'not_requested',
  alter column country set default 'France',
  alter column vat_billing_rate set default 20;

do $novacab$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.ldm_prospects'::regclass and contype='p') then
    alter table public.ldm_prospects add constraint ldm_prospects_pkey primary key (id);
  end if;
end $novacab$;

-- Restauration idempotente des six prospects historiques, tous déjà convertis
-- vers un dossier client. Les UUID d'origine préservent les liens aux lettres de mission.
insert into public.ldm_prospects
select * from retired_novacab_entree_mission.prospects
on conflict (id) do nothing;

update public.ldm_prospects
   set answers = coalesce(answers,'{}'::jsonb),
       selections = coalesce(selections,'[]'::jsonb),
       pricing_options = coalesce(pricing_options,'{"coefficient":1,"coefficientNote":""}'::jsonb),
       quote_snapshot = coalesce(quote_snapshot,'{}'::jsonb),
       team_assignment = coalesce(team_assignment,'{}'::jsonb),
       country = coalesce(country,'France'),
       status = coalesce(status,'prospect'),
       opening_status = coalesce(opening_status,'not_requested'),
       first_fiscal_year_type = coalesce(first_fiscal_year_type,'court_31_12'),
       software = coalesce(software,'MYUNISOFT'),
       vat_billing_rate = case
         when vat_billing_rate between 0 and 100 then vat_billing_rate
         when lower(coalesce(vat_regime,'')) like '%franchise%' then 0
         else 20
       end
 where answers is null or selections is null or pricing_options is null
    or quote_snapshot is null or team_assignment is null or country is null
    or status is null or opening_status is null or first_fiscal_year_type is null
    or software is null or vat_billing_rate is null
    or vat_billing_rate < 0 or vat_billing_rate > 100;

alter table public.ldm_prospects
  alter column portefeuille_id set not null,
  alter column company_name set not null,
  alter column created_by_user_id set not null,
  alter column created_at set not null,
  alter column updated_at set not null,
  alter column status set not null,
  alter column opening_status set not null,
  alter column first_fiscal_year_type set not null,
  alter column country set not null,
  alter column vat_billing_rate set not null,
  alter column answers set not null,
  alter column selections set not null,
  alter column pricing_options set not null,
  alter column quote_snapshot set not null,
  alter column team_assignment set not null;

do $novacab$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.ldm_prospects'::regclass and conname='ldm_prospects_status_check') then
    alter table public.ldm_prospects add constraint ldm_prospects_status_check
      check (status in ('prospect','offer_draft','offer_sent','accepted','rejected','signed'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.ldm_prospects'::regclass and conname='ldm_prospects_opening_status_check') then
    alter table public.ldm_prospects add constraint ldm_prospects_opening_status_check
      check (opening_status in ('not_requested','pending','rejected','created'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.ldm_prospects'::regclass and conname='ldm_prospects_first_fiscal_year_type_check') then
    alter table public.ldm_prospects add constraint ldm_prospects_first_fiscal_year_type_check
      check (first_fiscal_year_type in ('court_31_12','long_personnalise'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.ldm_prospects'::regclass and conname='ldm_prospects_vat_due_day_check') then
    alter table public.ldm_prospects add constraint ldm_prospects_vat_due_day_check
      check (vat_due_day is null or vat_due_day between 1 and 31);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.ldm_prospects'::regclass and conname='ldm_prospects_vat_billing_rate_check') then
    alter table public.ldm_prospects add constraint ldm_prospects_vat_billing_rate_check
      check (vat_billing_rate between 0 and 100);
  end if;
end $novacab$;

create index if not exists ldm_prospects_portefeuille_status_idx
  on public.ldm_prospects(portefeuille_id,status);
create index if not exists ldm_prospects_updated_idx
  on public.ldm_prospects(portefeuille_id,updated_at desc);
create unique index if not exists ldm_prospects_converted_client_uidx
  on public.ldm_prospects(converted_client_id) where converted_client_id is not null;
create unique index if not exists clients_novacab_process_prospect_uidx
  on public.clients ((data->>'novacabProcessProspectId'))
  where nullif(data->>'novacabProcessProspectId','') is not null;

-- Cloisonnement multi-cabinets : aucun accès direct au-delà des colonnes métier.
alter table public.ldm_prospects enable row level security;
revoke all on table public.ldm_prospects from public, anon, authenticated;
grant select on table public.ldm_prospects to authenticated;

grant insert (
  portefeuille_id, company_name, contact_name, email, phone, activity, legal_form,
  vat_regime, vat_periodicity, vat_due_day, vat_billing_rate, siren, siret,
  address, postal_code, city, company_creation_date, first_fiscal_year_end,
  first_fiscal_year_type, software, team_assignment, notes, created_by_user_id,
  updated_at, leaders, trade_name, naf_code, workforce_band, administrative_status,
  address_extra, country, payroll_count, payroll_unit_price, payroll_ht,
  accounting_ht, bilan_ag_monthly_ht, total_accounting_monthly_ht,
  total_payroll_accounting_monthly_ht, annual_payroll_ht, annual_accounting_ht,
  annual_payroll_accounting_ht, annual_accounting_ttc, annual_payroll_accounting_ttc,
  bilan_ht, ag_ht, billing_mode
) on table public.ldm_prospects to authenticated;

grant update (
  company_name, contact_name, email, phone, activity, legal_form,
  vat_regime, vat_periodicity, vat_due_day, vat_billing_rate, siren, siret,
  address, postal_code, city, company_creation_date, first_fiscal_year_end,
  first_fiscal_year_type, software, team_assignment, notes, updated_at,
  leaders, trade_name, naf_code, workforce_band, administrative_status,
  address_extra, country, payroll_count, payroll_unit_price, payroll_ht,
  accounting_ht, bilan_ag_monthly_ht, total_accounting_monthly_ht,
  total_payroll_accounting_monthly_ht, annual_payroll_ht, annual_accounting_ht,
  annual_payroll_accounting_ht, annual_accounting_ttc, annual_payroll_accounting_ttc,
  bilan_ht, ag_ht, billing_mode
) on table public.ldm_prospects to authenticated;

drop policy if exists ldm_prospects_read on public.ldm_prospects;
create policy ldm_prospects_read on public.ldm_prospects
  for select to authenticated
  using (
    (select public.is_current_user_active())
    and ((select public.is_super_admin()) or portefeuille_id = (select public.pilotage_my_portefeuille()))
  );

drop policy if exists ldm_prospects_insert on public.ldm_prospects;
create policy ldm_prospects_insert on public.ldm_prospects
  for insert to authenticated
  with check (
    (select public.is_current_user_active())
    and created_by_user_id = auth.uid()
    and ((select public.is_super_admin()) or portefeuille_id = (select public.pilotage_my_portefeuille()))
  );

drop policy if exists ldm_prospects_update on public.ldm_prospects;
create policy ldm_prospects_update on public.ldm_prospects
  for update to authenticated
  using (
    (select public.is_current_user_active())
    and ((select public.is_super_admin()) or portefeuille_id = (select public.pilotage_my_portefeuille()))
  )
  with check (
    (select public.is_current_user_active())
    and ((select public.is_super_admin()) or portefeuille_id = (select public.pilotage_my_portefeuille()))
  );

-- Fonctions métier : authentification + membre actif + périmètre du portefeuille.
create schema if not exists novacab_private;
revoke all on schema novacab_private from public, anon;
grant usage on schema novacab_private to authenticated;
create or replace function novacab_private.pilotage_list_opening_team(p_prospect_id uuid)
returns table(id text, nom text, role text, roles text[])
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $novacab$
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
$novacab$;
create or replace function novacab_private.pilotage_request_client_opening(p_prospect_id uuid, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $novacab$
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
$novacab$;
create or replace function novacab_private.pilotage_create_client_from_prospect(p_prospect_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $novacab$
declare
  v_actor public.team%rowtype;
  v_prospect public.ldm_prospects%rowtype;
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

  if length(regexp_replace(coalesce(v_prospect.siren,''),'[^0-9]','','g')) = 9
     and exists (
       select 1 from public.clients c
       where c.portefeuille_id = v_prospect.portefeuille_id
         and regexp_replace(coalesce(c.data->>'siren',''),'[^0-9]','','g') =
             regexp_replace(v_prospect.siren,'[^0-9]','','g')
         and coalesce(c.data->>'novacabProcessProspectId','') <> v_prospect.id::text
     ) then
    raise exception 'Un dossier Novacab existe déjà pour ce SIREN dans ce portefeuille.' using errcode='23505';
  end if;

  if v_prospect.opening_status <> 'pending' then raise exception 'Une demande d’ouverture doit d’abord être soumise'; end if;
  -- Tout membre actif du portefeuille peut créer directement le dossier préparé.
  -- Les contrôles d'identité, de portefeuille et de cohérence restent obligatoires.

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

  if v_expert_id is not null then
    select t.nom into v_expert_name from public.team t where t.id=v_expert_id and t.portefeuille_id=v_prospect.portefeuille_id and coalesce(t.statut,'actif')='actif' and (t.role='expert' or 'expert'=any(coalesce(t.roles,array[]::text[])));
    if not found then raise exception 'L’expert sélectionné n’est pas actif dans ce portefeuille'; end if;
  end if;
  if v_chef_id is not null then
    select t.nom into v_chef_name from public.team t where t.id=v_chef_id and t.portefeuille_id=v_prospect.portefeuille_id and coalesce(t.statut,'actif')='actif' and (t.role='chef_mission' or 'chef_mission'=any(coalesce(t.roles,array[]::text[])));
    if not found then raise exception 'Le chef de mission sélectionné n’est pas actif dans ce portefeuille'; end if;
  end if;
  if v_collab_id is not null then
    select t.nom into v_collab_name from public.team t where t.id=v_collab_id and t.portefeuille_id=v_prospect.portefeuille_id and coalesce(t.statut,'actif')='actif' and (t.role='collaborateur' or 'collaborateur'=any(coalesce(t.roles,array[]::text[])));
    if not found then raise exception 'Le collaborateur sélectionné n’est pas actif dans ce portefeuille'; end if;
  end if;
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
    'collab',coalesce(v_collab_name,''),
    'collaborateur_id',coalesce(v_collab_id,''),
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
    'tauxTvaFacture',coalesce(v_prospect.vat_billing_rate,20),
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
$novacab$;
create or replace function novacab_private.pilotage_sync_initial_client_budget(p_prospect_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $novacab$
declare
  v_prospect public.ldm_prospects%rowtype;
  v_actor public.team%rowtype;
  v_payroll_month numeric(14,2);
  v_bilan_ag_year numeric(14,2);
  v_bilan_ag_month numeric(14,2);
  v_accounting_month numeric(14,2);
  v_total_accounting_month numeric(14,2);
  v_total_month numeric(14,2);
  v_annual_payroll numeric(14,2);
  v_annual_accounting numeric(14,2);
  v_annual_total numeric(14,2);
  v_vat_rate numeric(5,4);
  v_year integer := extract(year from now())::integer;
begin
  if auth.uid() is null then raise exception 'Authentification requise' using errcode='42501'; end if;
  select * into v_actor from public.team
   where auth_user_id=auth.uid() and coalesce(statut,'actif')='actif'
   order by created_at asc limit 1;
  if not found then raise exception 'Membre Novacab actif introuvable' using errcode='42501'; end if;
  select * into v_prospect from public.ldm_prospects where id=p_prospect_id;
  if not found then raise exception 'Prospect introuvable'; end if;
  if v_prospect.converted_client_id is null then raise exception 'Le dossier client doit être créé avant la synchronisation du budget'; end if;
  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_prospect.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode='42501';
  end if;

  v_payroll_month := coalesce(v_prospect.payroll_count,0) * coalesce(v_prospect.payroll_unit_price,0);
  v_bilan_ag_year := coalesce(v_prospect.bilan_ht,0) + coalesce(v_prospect.ag_ht,0);
  v_bilan_ag_month := v_bilan_ag_year / 12;
  v_accounting_month := coalesce(v_prospect.accounting_ht,0);
  v_total_accounting_month := v_accounting_month + v_bilan_ag_month;
  v_total_month := v_total_accounting_month + v_payroll_month;
  v_annual_payroll := v_payroll_month * 12;
  v_annual_accounting := v_total_accounting_month * 12;
  v_annual_total := v_annual_accounting + v_annual_payroll;
  v_vat_rate := coalesce(v_prospect.vat_billing_rate,20)::numeric / 100;

  insert into public.process_client_budgets (
    portefeuille_id, budget_year, client_name, client_id, billing_mode,
    payroll_count, unit_price_ht, payroll_ht, accounting_ht,
    bilan_ag_ht, bilan_ag_monthly_ht, total_accounting_monthly_ht,
    total_monthly_ht, annual_payroll_ht, annual_accounting_ht,
    annual_total_ht, annual_accounting_ttc, annual_total_ttc,
    dossier_status, source_file, import_batch_id, imported_by
  ) values (
    v_prospect.portefeuille_id, v_year, v_prospect.company_name, v_prospect.converted_client_id, 'Mensuel',
    v_prospect.payroll_count, v_prospect.payroll_unit_price, v_payroll_month, v_accounting_month,
    v_bilan_ag_year, v_bilan_ag_month, v_total_accounting_month,
    v_total_month, v_annual_payroll, v_annual_accounting,
    v_annual_total, v_annual_accounting * (1 + v_vat_rate), v_annual_total * (1 + v_vat_rate),
    'Actif', 'Création client Novacab Process', gen_random_uuid(), auth.uid()
  )
  on conflict (portefeuille_id, budget_year, client_name) do update set
    client_id=excluded.client_id, billing_mode=excluded.billing_mode,
    payroll_count=excluded.payroll_count, unit_price_ht=excluded.unit_price_ht,
    payroll_ht=excluded.payroll_ht, accounting_ht=excluded.accounting_ht,
    bilan_ag_ht=excluded.bilan_ag_ht, bilan_ag_monthly_ht=excluded.bilan_ag_monthly_ht,
    total_accounting_monthly_ht=excluded.total_accounting_monthly_ht,
    total_monthly_ht=excluded.total_monthly_ht, annual_payroll_ht=excluded.annual_payroll_ht,
    annual_accounting_ht=excluded.annual_accounting_ht, annual_total_ht=excluded.annual_total_ht,
    annual_accounting_ttc=excluded.annual_accounting_ttc, annual_total_ttc=excluded.annual_total_ttc,
    dossier_status=excluded.dossier_status, updated_at=now();

  return jsonb_build_object('synced',true,'client_id',v_prospect.converted_client_id,'budget_year',v_year,'annual_total_ht',v_annual_total);
end;
$novacab$;
create or replace function novacab_private.pilotage_delete_prospect(p_prospect_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp, pg_temp
as $novacab$
declare
  v_actor public.team%rowtype;
  v_prospect public.ldm_prospects%rowtype;
  v_roles text[];
  v_is_super boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise' using errcode='42501';
  end if;

  select t.* into v_actor
    from public.team t
   where t.auth_user_id=auth.uid()
     and lower(coalesce(t.statut,'actif'))='actif'
   order by t.created_at asc
   limit 1;
  if not found then
    raise exception 'Membre Novacab actif introuvable' using errcode='42501';
  end if;

  select lp.* into v_prospect
    from public.ldm_prospects lp
   where lp.id = p_prospect_id
   for update;
  if not found then
    raise exception 'Prospect introuvable' using errcode='P0002';
  end if;

  v_is_super := public.is_super_admin();
  if not v_is_super and v_actor.portefeuille_id is distinct from v_prospect.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode='42501';
  end if;

  if v_prospect.converted_client_id is not null or v_prospect.opening_status = 'created' then
    raise exception 'Suppression impossible : ce prospect est déjà lié à un dossier Novacab';
  end if;
  if v_prospect.opening_status = 'pending' then
    raise exception 'Suppression impossible : une création de dossier est à finaliser';
  end if;

  v_roles := array_remove(array[v_actor.role] || coalesce(v_actor.roles,array[]::text[]),null);
  if not v_is_super
     and v_prospect.created_by_user_id is distinct from auth.uid()
     and not (v_roles && array['expert','associe','admin']::text[]) then
    raise exception 'Vous ne pouvez supprimer que vos propres prospects, sauf habilitation responsable'
      using errcode='42501';
  end if;

  delete from public.pilotage_engagement_letters
   where prospect_id=p_prospect_id
     and portefeuille_id=v_prospect.portefeuille_id;
  delete from public.ldm_prospects lp where lp.id = p_prospect_id;

  return jsonb_build_object('status','deleted','prospect_id',p_prospect_id);
end;
$novacab$;
create or replace function novacab_private.pilotage_sync_prospect_vat_settings_to_client()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $novacab$
begin
  if new.converted_client_id is not null then
    update public.clients c
       set data = coalesce(c.data, '{}'::jsonb) || jsonb_build_object(
         'tvaRegime', coalesce(new.vat_regime, ''),
         'tvaPeriodicite', coalesce(new.vat_periodicity, ''),
         'tvaExig', coalesce(new.vat_due_day::text, ''),
         'tauxTvaFacture', coalesce(new.vat_billing_rate, 20)
       )
     where c.id = new.converted_client_id
       and c.portefeuille_id = new.portefeuille_id;
  end if;
  return new;
end;
$novacab$;
revoke all on function novacab_private.pilotage_list_opening_team(uuid) from public, anon;
grant execute on function novacab_private.pilotage_list_opening_team(uuid) to authenticated;
revoke all on function novacab_private.pilotage_request_client_opening(uuid,text) from public, anon;
grant execute on function novacab_private.pilotage_request_client_opening(uuid,text) to authenticated;
revoke all on function novacab_private.pilotage_create_client_from_prospect(uuid) from public, anon;
grant execute on function novacab_private.pilotage_create_client_from_prospect(uuid) to authenticated;
revoke all on function novacab_private.pilotage_sync_initial_client_budget(uuid) from public, anon;
grant execute on function novacab_private.pilotage_sync_initial_client_budget(uuid) to authenticated;
revoke all on function novacab_private.pilotage_delete_prospect(uuid) from public, anon;
grant execute on function novacab_private.pilotage_delete_prospect(uuid) to authenticated;
revoke all on function novacab_private.pilotage_sync_prospect_vat_settings_to_client() from public, anon, authenticated;

-- Privilèges des wrappers configurés après leur création.
create or replace function public.pilotage_list_opening_team(p_prospect_id uuid)
returns table(id text, nom text, role text, roles text[])
language sql
security invoker
set search_path = pg_catalog, public, auth, novacab_private, pg_temp
as $novacab$ select * from novacab_private.pilotage_list_opening_team(p_prospect_id); $novacab$;

create or replace function public.pilotage_request_client_opening(p_prospect_id uuid, p_note text default null)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, public, auth, novacab_private, pg_temp
as $novacab$ select novacab_private.pilotage_request_client_opening(p_prospect_id,p_note); $novacab$;

create or replace function public.pilotage_create_client_from_prospect(p_prospect_id uuid)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, public, auth, novacab_private, pg_temp
as $novacab$ select novacab_private.pilotage_create_client_from_prospect(p_prospect_id); $novacab$;

create or replace function public.pilotage_sync_initial_client_budget(p_prospect_id uuid)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, public, auth, novacab_private, pg_temp
as $novacab$ select novacab_private.pilotage_sync_initial_client_budget(p_prospect_id); $novacab$;

create or replace function public.pilotage_delete_prospect(p_prospect_id uuid)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, public, auth, novacab_private, pg_temp
as $novacab$ select novacab_private.pilotage_delete_prospect(p_prospect_id); $novacab$;
revoke all on function public.pilotage_list_opening_team(uuid) from public, anon;
grant execute on function public.pilotage_list_opening_team(uuid) to authenticated;
revoke all on function public.pilotage_request_client_opening(uuid,text) from public, anon;
grant execute on function public.pilotage_request_client_opening(uuid,text) to authenticated;
revoke all on function public.pilotage_create_client_from_prospect(uuid) from public, anon;
grant execute on function public.pilotage_create_client_from_prospect(uuid) to authenticated;
revoke all on function public.pilotage_sync_initial_client_budget(uuid) from public, anon;
grant execute on function public.pilotage_sync_initial_client_budget(uuid) to authenticated;
revoke all on function public.pilotage_delete_prospect(uuid) from public, anon;
grant execute on function public.pilotage_delete_prospect(uuid) to authenticated;
drop trigger if exists pilotage_sync_prospect_vat_settings_to_client on public.ldm_prospects;
create trigger pilotage_sync_prospect_vat_settings_to_client
  after insert or update of vat_regime, vat_periodicity, vat_due_day, vat_billing_rate, converted_client_id
  on public.ldm_prospects
  for each row execute function novacab_private.pilotage_sync_prospect_vat_settings_to_client();
notify pgrst, 'reload schema';
commit;
