-- Sépare le régime déclaratif du taux de TVA appliqué aux honoraires.
begin;

alter table public.ldm_prospects
  add column if not exists vat_billing_rate numeric(5,2);

-- Reprise fidèle de l'ancien calcul pour ne pas modifier les prospects existants.
update public.ldm_prospects
   set vat_billing_rate = case
     when lower(coalesce(vat_regime,'')) like '%franchise%'
       or lower(coalesce(vat_regime,'')) like '%non applicable%' then 0
     else 20
   end
 where vat_billing_rate is null;

alter table public.ldm_prospects
  alter column vat_billing_rate set default 20,
  alter column vat_billing_rate set not null;

grant insert (vat_billing_rate) on table public.ldm_prospects to authenticated;
grant update (vat_billing_rate) on table public.ldm_prospects to authenticated;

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
$$;

create or replace function public.pilotage_sync_initial_client_budget(p_prospect_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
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
  v_vat_rate := coalesce(v_prospect.vat_billing_rate,20) / 100.0;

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
$$;

revoke all on function public.pilotage_create_client_from_prospect(uuid) from public, anon;
grant execute on function public.pilotage_create_client_from_prospect(uuid) to authenticated;
revoke all on function public.pilotage_sync_initial_client_budget(uuid) from public, anon;
grant execute on function public.pilotage_sync_initial_client_budget(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
