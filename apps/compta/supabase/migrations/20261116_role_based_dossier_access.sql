-- NOVACAB PROCESS 0.6.73 — cloisonnement des dossiers et demandes par affectation
-- Les profils Expert, Admin et Directeur de mission gardent une vue complète du portefeuille.
-- Les autres profils ne voient que les dossiers où leur fiche team est affectée.

begin;

create or replace function public.pilotage_is_full_dossier_manager(p_portefeuille_id text)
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
          ('admin','super_admin','expert','directeur_mission','directeur_de_mission')
        or exists (
          select 1
          from jsonb_array_elements_text(
            case when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles) else '[]'::jsonb end
          ) r(role_name)
          where lower(regexp_replace(trim(r.role_name), '[ -]+', '_', 'g')) in
            ('admin','super_admin','expert','directeur_mission','directeur_de_mission')
        )
      )
  );
$$;
revoke all on function public.pilotage_is_full_dossier_manager(text) from public, anon;
grant execute on function public.pilotage_is_full_dossier_manager(text) to authenticated;

-- Une affectation par identifiant team est prioritaire. Les noms ne servent que de
-- compatibilité avec les anciens dossiers qui n'ont pas encore d'identifiants d'affectation.
create or replace function public.pilotage_can_access_client_data(p_portefeuille_id text, p_data jsonb)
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
        public.pilotage_is_full_dossier_manager(p_portefeuille_id)
        or (
          coalesce(p_data->>'collaborateur_id', p_data->>'responsable_id', p_data->>'responsableId') = t.id::text
          or p_data->>'expert_id' = t.id::text
          or p_data->>'directeurMission_id' = t.id::text
          or p_data->>'chefMission_id' = t.id::text
          or p_data->>'collaborateurAssistant_id' = t.id::text
          or (
            nullif(trim(p_data->>'collaborateur_id'),'') is null
            and nullif(trim(p_data->>'responsable_id'),'') is null
            and nullif(trim(p_data->>'responsableId'),'') is null
            and lower(trim(coalesce(p_data->>'collab',''))) = lower(trim(coalesce(t.nom,'')))
          )
          or (nullif(trim(p_data->>'expert_id'),'') is null and lower(trim(coalesce(p_data->>'expert',''))) = lower(trim(coalesce(t.nom,''))) and coalesce(trim(p_data->>'expert'),'') <> '')
          or (nullif(trim(p_data->>'directeurMission_id'),'') is null and lower(trim(coalesce(p_data->>'directeurMission',''))) = lower(trim(coalesce(t.nom,''))) and coalesce(trim(p_data->>'directeurMission'),'') <> '')
          or (nullif(trim(p_data->>'chefMission_id'),'') is null and lower(trim(coalesce(p_data->>'chefMission',''))) = lower(trim(coalesce(t.nom,''))) and coalesce(trim(p_data->>'chefMission'),'') <> '')
          or (nullif(trim(p_data->>'collaborateurAssistant_id'),'') is null and lower(trim(coalesce(p_data->>'collaborateurAssistant',''))) = lower(trim(coalesce(t.nom,''))) and coalesce(trim(p_data->>'collaborateurAssistant'),'') <> '')
        )
      )
  );
$$;
revoke all on function public.pilotage_can_access_client_data(text,jsonb) from public, anon;
grant execute on function public.pilotage_can_access_client_data(text,jsonb) to authenticated;

-- Contrôle commun utilisé par les tables métiers rattachées à un dossier client.
create or replace function public.pilotage_can_access_client_id(p_portefeuille_id text, p_client_id text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select public.pilotage_is_full_dossier_manager(p_portefeuille_id)
    or exists (
      select 1 from public.clients c
      where c.id::text = p_client_id
        and c.portefeuille_id::text = p_portefeuille_id
        and public.pilotage_can_access_client_data(c.portefeuille_id::text, c.data)
    );
$$;
revoke all on function public.pilotage_can_access_client_id(text,text) from public, anon;
grant execute on function public.pilotage_can_access_client_id(text,text) to authenticated;

-- Les politiques permissives existantes restent en place, mais cette politique restrictive
-- impose le périmètre d'affectation à toutes les lectures authentifiées de public.clients.
alter table public.clients enable row level security;
drop policy if exists pilotage_clients_scope_allow on public.clients;
create policy pilotage_clients_scope_allow on public.clients
  as permissive for select to authenticated
  using (public.pilotage_can_access_client_data(portefeuille_id::text, data));
drop policy if exists pilotage_clients_scope_guard on public.clients;
create policy pilotage_clients_scope_guard on public.clients
  as restrictive for select to authenticated
  using (public.pilotage_can_access_client_data(portefeuille_id::text, data));

-- Étend le même cloisonnement à toutes les tables métiers qui portent directement
-- client_id + portefeuille_id (procédures, LCB-FT, documents, missions, factures, etc.).
-- La politique restrictive bloque aussi les UPDATE/DELETE hors dossiers affectés.
do $$
declare r record;
begin
  for r in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables tb on tb.table_schema=c.table_schema and tb.table_name=c.table_name and tb.table_type='BASE TABLE'
    where c.table_schema='public' and c.column_name in ('client_id','portefeuille_id')
      and c.table_name not in ('clients','process_admin_requests','administration_requests')
    group by c.table_name
    having count(distinct c.column_name)=2
  loop
    execute format('alter table public.%I enable row level security', r.table_name);
    execute format('drop policy if exists pilotage_client_scope_guard on public.%I', r.table_name);
    execute format('create policy pilotage_client_scope_guard on public.%I as restrictive for all to authenticated using (public.pilotage_can_access_client_id(portefeuille_id::text, client_id::text)) with check (public.pilotage_can_access_client_id(portefeuille_id::text, client_id::text))', r.table_name);
  end loop;
end $$;

-- Les tables enfants héritent du droit d'accès au dossier parent.
do $$
declare r record;
begin
  for r in select * from (values
    ('pilotage_procedure_steps','pilotage_procedures','procedure_id'),
    ('pilotage_procedure_events','pilotage_procedures','procedure_id'),
    ('pilotage_procedure_comments','pilotage_procedures','procedure_id'),
    ('pilotage_procedure_attachments','pilotage_procedures','procedure_id'),
    ('lcbft_case_events','lcbft_cases','case_id'),
    ('lcbft_diligence_history','lcbft_cases','case_id'),
    ('lcbft_sensitive_operation_history','lcbft_cases','case_id'),
    ('lcbft_questionnaires','lcbft_cases','case_id'),
    ('lcbft_questionnaire_events','lcbft_cases','case_id'),
    ('lcbft_knowledge_verifications','lcbft_cases','case_id'),
    ('lcbft_confidential_declaration_history','lcbft_confidential_declarations','declaration_id'),
    ('pilotage_mission_events','pilotage_missions','mission_id'),
    ('mission_pricing_lines','missions','mission_id'),
    ('mission_audit_logs','missions','mission_id'),
    ('pilotage_fin_mission_events','pilotage_fins_mission','fin_mission_id')
  ) as x(child_table,parent_table,parent_fk)
  loop
    if to_regclass('public.'||r.child_table) is not null and to_regclass('public.'||r.parent_table) is not null
       and exists(select 1 from information_schema.columns where table_schema='public' and table_name=r.child_table and column_name=r.parent_fk) then
      execute format('alter table public.%I enable row level security', r.child_table);
      execute format('drop policy if exists pilotage_parent_scope_guard on public.%I', r.child_table);
      execute format('create policy pilotage_parent_scope_guard on public.%I as restrictive for all to authenticated using (exists (select 1 from public.%I p where p.id=%I.%I and public.pilotage_can_access_client_id(p.portefeuille_id::text,p.client_id::text))) with check (exists (select 1 from public.%I p where p.id=%I.%I and public.pilotage_can_access_client_id(p.portefeuille_id::text,p.client_id::text)))', r.child_table,r.parent_table,r.child_table,r.parent_fk,r.parent_table,r.child_table,r.parent_fk);
    end if;
  end loop;
end $$;

-- Les fichiers stockés héritent eux aussi de l'accès au dossier / à la procédure.
drop policy if exists pilotage_client_storage_scope_guard on storage.objects;
create policy pilotage_client_storage_scope_guard on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'pilotage-client-documents' or public.pilotage_can_access_client_id((storage.foldername(name))[1], (storage.foldername(name))[2]))
  with check (bucket_id <> 'pilotage-client-documents' or public.pilotage_can_access_client_id((storage.foldername(name))[1], (storage.foldername(name))[2]));

drop policy if exists pilotage_procedure_storage_scope_guard on storage.objects;
create policy pilotage_procedure_storage_scope_guard on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'pilotage-procedure-files' or exists (
    select 1 from public.pilotage_procedures p
    where p.id::text=split_part(name,'/',2)
      and p.portefeuille_id=split_part(name,'/',1)
      and public.pilotage_can_access_client_id(p.portefeuille_id::text,p.client_id::text)
  ))
  with check (bucket_id <> 'pilotage-procedure-files' or exists (
    select 1 from public.pilotage_procedures p
    where p.id::text=split_part(name,'/',2)
      and p.portefeuille_id=split_part(name,'/',1)
      and public.pilotage_can_access_client_id(p.portefeuille_id::text,p.client_id::text)
  ));

-- La fonction historique de rôle admin est étendue au Directeur de mission.
create or replace function public.process_is_admin(p_portefeuille_id text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.pilotage_is_full_dossier_manager(p_portefeuille_id);
$$;
revoke all on function public.process_is_admin(text) from public, anon;
grant execute on function public.process_is_admin(text) to authenticated;

-- Un collaborateur ne peut créer une demande que pour un dossier qui lui est affecté.
-- Les profils à vue complète conservent la possibilité de demandes transversales sans client.
drop policy if exists process_admin_requests_insert_scope_guard on public.process_admin_requests;
create policy process_admin_requests_insert_scope_guard on public.process_admin_requests
  as restrictive for insert to authenticated
  with check (
    created_by = auth.uid()
    and portefeuille_id = (select t.portefeuille_id::text from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif' limit 1)
    and (
      public.process_is_admin(portefeuille_id)
      or (
        client_id is not null
        and exists (
          select 1 from public.clients c
          where c.id::text = process_admin_requests.client_id
            and c.portefeuille_id::text = process_admin_requests.portefeuille_id
            and public.pilotage_can_access_client_data(c.portefeuille_id::text, c.data)
        )
      )
    )
  );

-- Les anciennes demandes Novacab sont également cloisonnées si la table existe.
do $$
begin
  if to_regclass('public.administration_requests') is not null
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='administration_requests' and column_name='created_by')
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='administration_requests' and column_name='portefeuille_id') then
    execute 'alter table public.administration_requests enable row level security';
    execute 'drop policy if exists pilotage_legacy_admin_requests_scope_allow on public.administration_requests';
    execute $policy$
      create policy pilotage_legacy_admin_requests_scope_allow on public.administration_requests
      as permissive for select to authenticated
      using (portefeuille_id::text = (select t.portefeuille_id::text from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif' limit 1) and (created_by::text = auth.uid()::text or public.process_is_admin(portefeuille_id::text)))
    $policy$;
    execute 'drop policy if exists pilotage_legacy_admin_requests_scope_guard on public.administration_requests';
    execute $policy$
      create policy pilotage_legacy_admin_requests_scope_guard on public.administration_requests
      as restrictive for select to authenticated
      using (
        portefeuille_id::text = (select t.portefeuille_id::text from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif' limit 1)
        and (created_by::text = auth.uid()::text or public.process_is_admin(portefeuille_id::text))
      )
    $policy$;
    if exists (select 1 from information_schema.columns where table_schema='public' and table_name='administration_requests' and column_name='client_id') then
      execute 'drop policy if exists pilotage_legacy_admin_requests_insert_allow on public.administration_requests';
      execute $policy$
        create policy pilotage_legacy_admin_requests_insert_allow on public.administration_requests
        as permissive for insert to authenticated
        with check (created_by::text = auth.uid()::text and portefeuille_id::text = (select t.portefeuille_id::text from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif' limit 1))
      $policy$;
      execute 'drop policy if exists pilotage_legacy_admin_requests_insert_guard on public.administration_requests';
      execute $policy$
        create policy pilotage_legacy_admin_requests_insert_guard on public.administration_requests
        as restrictive for insert to authenticated
        with check (
          created_by::text = auth.uid()::text
          and portefeuille_id::text = (select t.portefeuille_id::text from public.team t where t.auth_user_id=auth.uid() and lower(coalesce(t.statut,'actif'))='actif' limit 1)
          and (public.process_is_admin(portefeuille_id::text) or (client_id is not null and exists (
            select 1 from public.clients c where c.id::text=administration_requests.client_id::text
              and c.portefeuille_id::text=administration_requests.portefeuille_id::text
              and public.pilotage_can_access_client_data(c.portefeuille_id::text,c.data)
          )))
        )
      $policy$;
    end if;
  end if;
end $$;

commit;
