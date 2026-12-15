-- NOVACAB PROCESS — Espace Plateforme propriétaire
-- Migration additive : seules les nouvelles tables/fonctions process_platform_* sont créées.
-- Aucune table partagée, policy ou fonction existante n'est modifiée.
-- Annulation : supprimer d'abord les fonctions process_platform_* (dans l'ordre inverse des dépendances),
-- puis les tables public.process_platform_audit_log et public.process_platform_owners.
-- Ne pas exécuter cette migration avant comparaison avec l'état réel de Supabase.

create table if not exists public.process_platform_owners (
  user_id uuid primary key references auth.users(id) on delete restrict,
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid null references auth.users(id) on delete set null
);

create table if not exists public.process_platform_audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (char_length(action) <= 100),
  cible text null check (cible is null or char_length(cible) <= 200),
  detail jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object' and octet_length(detail::text) <= 4096),
  created_at timestamptz not null default now()
);

create index if not exists process_platform_audit_created_idx
  on public.process_platform_audit_log (created_at desc, id desc);

alter table public.process_platform_owners enable row level security;
alter table public.process_platform_audit_log enable row level security;

-- Aucune policy n'est créée : authenticated/anon ne peuvent ni lire ni écrire directement.
revoke all on table public.process_platform_owners from public, anon, authenticated;
revoke all on table public.process_platform_audit_log from public, anon, authenticated;

create or replace function public.process_is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.process_platform_owners o
    where o.user_id = auth.uid()
      and o.actif = true
  );
$$;
revoke all on function public.process_is_platform_owner() from public, anon;
grant execute on function public.process_is_platform_owner() to authenticated;

-- Point de contrôle unique pour brancher ultérieurement l'exigence aal2.
-- Ajouter ici le contrôle auth.jwt()->>'aal' = 'aal2', sans modifier les RPC métier.
create or replace function public.process_platform_assert_owner()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.process_is_platform_owner() then
    raise exception 'Accès Plateforme refusé.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.process_platform_assert_owner() from public, anon, authenticated;

create or replace function public.process_platform_open()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.process_platform_assert_owner();
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.open', 'platform', jsonb_build_object('source', 'application'));
  return true;
end;
$$;

create or replace function public.process_platform_list_cabinets()
returns table (
  portefeuille_id text,
  nom text,
  membres_actifs bigint,
  dossiers_actifs bigint,
  dossiers_sans_affectation bigint,
  derniere_activite timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.process_platform_assert_owner();
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.cabinets.list', 'cabinets', '{}'::jsonb);

  if to_regclass('public.portefeuilles') is not null then
    return query execute $q$
      with cabinet_rows as (
        select coalesce(to_jsonb(p)->>'id', to_jsonb(p)->>'portefeuille_id') as pid,
               coalesce(to_jsonb(p)->>'nom', to_jsonb(p)->>'name', to_jsonb(p)->>'libelle') as pname
        from public.portefeuilles p
      ), all_ids as (
        select pid from cabinet_rows where pid is not null
        union select t.portefeuille_id::text from public.team t where t.portefeuille_id is not null
        union select c.portefeuille_id::text from public.clients c where c.portefeuille_id is not null
      ), team_counts as (
        select t.portefeuille_id::text pid,
               count(*) filter (where lower(coalesce(t.statut,'actif')) in ('actif','active'))::bigint active_members,
               max(u.last_sign_in_at) last_seen
        from public.team t left join auth.users u on u.id=t.auth_user_id
        group by t.portefeuille_id
      ), client_counts as (
        select c.portefeuille_id::text pid,
               count(*) filter (where lower(coalesce(c.data->>'statutDossier','actif')) in ('actif','active')
                 and coalesce(c.data->'corbeilleDossier','false'::jsonb) not in ('true'::jsonb,'{}'::jsonb)
                 and coalesce(c.data->'archiveDossier','false'::jsonb) not in ('true'::jsonb,'{}'::jsonb))::bigint active_clients,
               count(*) filter (where coalesce(nullif(trim(c.data->>'collaborateur_id'),''),nullif(trim(c.data->>'responsable_id'),''),nullif(trim(c.data->>'responsableId'),''),nullif(trim(c.data->>'expert_id'),''),nullif(trim(c.data->>'chefMission_id'),''),nullif(trim(c.data->>'collaborateurAssistant_id'),''),nullif(trim(c.data->>'collab'),''),nullif(trim(c.data->>'expert'),''),nullif(trim(c.data->>'chefMission'),''),nullif(trim(c.data->>'collaborateurAssistant'),'')) is null)::bigint unassigned
        from public.clients c group by c.portefeuille_id
      )
      select i.pid,
             coalesce(cr.pname, max(t.cabinet_nom), i.pid) as cabinet_name,
             coalesce(max(tc.active_members),0)::bigint,
             coalesce(max(cc.active_clients),0)::bigint,
             coalesce(max(cc.unassigned),0)::bigint,
             max(tc.last_seen)
      from all_ids i
      left join cabinet_rows cr on cr.pid=i.pid
      left join public.team t on t.portefeuille_id::text=i.pid
      left join team_counts tc on tc.pid=i.pid
      left join client_counts cc on cc.pid=i.pid
      group by i.pid,cr.pname
      order by coalesce(cr.pname, max(t.cabinet_nom), i.pid)
    $q$;
  else
    return query
      with all_ids as (
        select portefeuille_id::text pid from public.team where portefeuille_id is not null
        union select portefeuille_id::text from public.clients where portefeuille_id is not null
      ), team_counts as (
        select t.portefeuille_id::text pid,
               count(*) filter (where lower(coalesce(t.statut,'actif')) in ('actif','active'))::bigint active_members,
               max(u.last_sign_in_at) last_seen, max(t.cabinet_nom) cabinet_name
        from public.team t left join auth.users u on u.id=t.auth_user_id group by t.portefeuille_id
      ), client_counts as (
        select c.portefeuille_id::text pid,
               count(*) filter (where lower(coalesce(c.data->>'statutDossier','actif')) in ('actif','active')
                 and coalesce(c.data->'corbeilleDossier','false'::jsonb) not in ('true'::jsonb,'{}'::jsonb)
                 and coalesce(c.data->'archiveDossier','false'::jsonb) not in ('true'::jsonb,'{}'::jsonb))::bigint active_clients,
               count(*) filter (where coalesce(nullif(trim(c.data->>'collaborateur_id'),''),nullif(trim(c.data->>'responsable_id'),''),nullif(trim(c.data->>'responsableId'),''),nullif(trim(c.data->>'expert_id'),''),nullif(trim(c.data->>'chefMission_id'),''),nullif(trim(c.data->>'collaborateurAssistant_id'),''),nullif(trim(c.data->>'collab'),''),nullif(trim(c.data->>'expert'),''),nullif(trim(c.data->>'chefMission'),''),nullif(trim(c.data->>'collaborateurAssistant'),'')) is null)::bigint unassigned
        from public.clients c group by c.portefeuille_id
      )
      select i.pid,coalesce(tc.cabinet_name,i.pid),coalesce(tc.active_members,0),coalesce(cc.active_clients,0),coalesce(cc.unassigned,0),tc.last_seen
      from all_ids i left join team_counts tc on tc.pid=i.pid left join client_counts cc on cc.pid=i.pid
      order by coalesce(tc.cabinet_name,i.pid);
  end if;
end;
$$;

create or replace function public.process_platform_list_users()
returns table (
  membre_id text,
  nom text,
  email text,
  roles text[],
  statut text,
  cabinet text,
  compte boolean,
  derniere_connexion timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.process_platform_assert_owner();
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.users.list', 'users', '{}'::jsonb);
  return query
    select t.id::text,coalesce(t.nom,''),coalesce(t.email,u.email,''),
      case when t.roles is not null then array(select jsonb_array_elements_text(to_jsonb(t.roles)))
           else array[coalesce(t.role,'')] end,
      coalesce(t.statut,'actif'),coalesce(t.cabinet_nom,t.portefeuille_id::text,''),
      t.auth_user_id is not null,u.last_sign_in_at
    from public.team t left join auth.users u on u.id=t.auth_user_id
    order by coalesce(t.nom,''),coalesce(t.email,u.email,'');
end;
$$;

create or replace function public.process_platform_integrity_checks()
returns table (
  check_id text,
  check_label text,
  anomaly_id text,
  label text,
  siren text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.process_platform_assert_owner();
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.integrity.list', 'integrity', '{}'::jsonb);
  return query
    select 'member_without_portfolio','Membre sans portefeuille',t.id::text,coalesce(t.nom,t.email,'Membre sans nom'),null::text
      from public.team t where t.portefeuille_id is null
    union all
    select 'member_without_account','Membre sans compte',t.id::text,coalesce(t.nom,t.email,'Membre sans nom'),null::text
      from public.team t where t.auth_user_id is null
    union all
    select 'duplicate_email','Adresse e-mail en doublon',t.id::text,coalesce(t.nom,t.email,'Membre sans nom'),null::text
      from public.team t join (select lower(trim(email)) email_key from public.team where nullif(trim(email),'') is not null group by lower(trim(email)) having count(*)>1) d on lower(trim(t.email))=d.email_key
    union all
    select 'client_without_portfolio','Dossier sans portefeuille',c.id::text,coalesce(c.data->>'nom',c.data->>'raisonSociale','Dossier sans nom'),nullif(c.data->>'siren','')
      from public.clients c where c.portefeuille_id is null
    union all
    select 'duplicate_siren','SIREN en doublon',c.id::text,coalesce(c.data->>'nom',c.data->>'raisonSociale','Dossier sans nom'),nullif(c.data->>'siren','')
      from public.clients c join (select regexp_replace(data->>'siren','\D','','g') siren_key from public.clients where nullif(regexp_replace(coalesce(data->>'siren',''),'\D','','g'),'') is not null group by regexp_replace(data->>'siren','\D','','g') having count(*)>1) d on regexp_replace(c.data->>'siren','\D','','g')=d.siren_key
    union all
    select 'client_unassigned','Dossier sans aucune affectation',c.id::text,coalesce(c.data->>'nom',c.data->>'raisonSociale','Dossier sans nom'),nullif(c.data->>'siren','')
      from public.clients c where nullif(trim(concat_ws('',c.data->>'collaborateur_id',c.data->>'responsable_id',c.data->>'responsableId',c.data->>'expert_id',c.data->>'chefMission_id',c.data->>'collaborateurAssistant_id',c.data->>'collab',c.data->>'expert',c.data->>'chefMission',c.data->>'collaborateurAssistant')),'') is null
    union all
    select case when t.id is null then 'assignment_member_unknown' else 'assignment_member_inactive' end,
      case when t.id is null then 'Affectation vers un membre inconnu' else 'Affectation vers un membre inactif' end,
      c.id::text,coalesce(c.data->>'nom',c.data->>'raisonSociale','Dossier sans nom'),nullif(c.data->>'siren','')
    from public.clients c
    cross join lateral (values
      (nullif(trim(c.data->>'collaborateur_id'),'')),
      (nullif(trim(c.data->>'responsable_id'),'')),
      (nullif(trim(c.data->>'responsableId'),'')),
      (nullif(trim(c.data->>'expert_id'),'')),
      (nullif(trim(c.data->>'chefMission_id'),'')),
      (nullif(trim(c.data->>'collaborateurAssistant_id'),''))
    ) assigned(member_id)
    left join public.team t on t.id::text=assigned.member_id
    where assigned.member_id is not null
      and (t.id is null or lower(coalesce(t.statut,'actif')) not in ('actif','active'))
    union all
    select 'client_in_trash','Dossier en corbeille',c.id::text,coalesce(c.data->>'nom',c.data->>'raisonSociale','Dossier sans nom'),nullif(c.data->>'siren','')
      from public.clients c where coalesce(c.data->'corbeilleDossier','false'::jsonb) not in ('false'::jsonb,'null'::jsonb,'""'::jsonb,'{}'::jsonb);
end;
$$;

create or replace function public.process_platform_health()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_migrations jsonb := '[]'::jsonb;
  v_migrations_status text := 'indisponible';
begin
  perform public.process_platform_assert_owner();
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.health.read', 'health', '{}'::jsonb);
  begin
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''version'',version::text,''name'',name) order by version),''[]''::jsonb) from supabase_migrations.schema_migrations'
      into v_migrations;
    v_migrations_status := 'disponible';
  exception when others then
    v_migrations := '[]'::jsonb;
    v_migrations_status := 'indisponible';
  end;
  return jsonb_build_object(
    'objects', jsonb_build_object(
      'process_platform_owners', to_regclass('public.process_platform_owners') is not null,
      'process_platform_audit_log', to_regclass('public.process_platform_audit_log') is not null,
      'clients', to_regclass('public.clients') is not null,
      'team', to_regclass('public.team') is not null,
      'portefeuilles', to_regclass('public.portefeuilles') is not null,
      'process_is_platform_owner', to_regprocedure('public.process_is_platform_owner()') is not null,
      'process_platform_list_cabinets', to_regprocedure('public.process_platform_list_cabinets()') is not null,
      'process_platform_list_users', to_regprocedure('public.process_platform_list_users()') is not null,
      'process_platform_integrity_checks', to_regprocedure('public.process_platform_integrity_checks()') is not null,
      'process_platform_health', to_regprocedure('public.process_platform_health()') is not null,
      'process_platform_audit_list', to_regprocedure('public.process_platform_audit_list(integer,text)') is not null,
      'process_platform_open', to_regprocedure('public.process_platform_open()') is not null,
      'process_platform_assert_owner', to_regprocedure('public.process_platform_assert_owner()') is not null,
      'auth_users', to_regclass('auth.users') is not null
    ),
    'migrations_status',v_migrations_status,
    'migrations',v_migrations
  );
end;
$$;

create or replace function public.process_platform_audit_list(p_limit integer default 50, p_cursor text default null)
returns table (
  id uuid,
  user_id uuid,
  action text,
  cible text,
  detail jsonb,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cursor_time timestamptz;
  v_cursor_id uuid;
begin
  perform public.process_platform_assert_owner();
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.audit.list', 'audit', jsonb_build_object('limit',least(greatest(coalesce(p_limit,50),1),100)));
  if p_cursor is not null then
    v_cursor_time := split_part(p_cursor, '|', 1)::timestamptz;
    v_cursor_id := split_part(p_cursor, '|', 2)::uuid;
  end if;
  return query
    select a.id,a.user_id,a.action,a.cible,a.detail,a.created_at
    from public.process_platform_audit_log a
    where p_cursor is null or (a.created_at,a.id) < (v_cursor_time,v_cursor_id)
    order by a.created_at desc,a.id desc
    limit least(greatest(coalesce(p_limit,50),1),100);
end;
$$;

revoke all on function public.process_platform_open() from public, anon;
revoke all on function public.process_platform_list_cabinets() from public, anon;
revoke all on function public.process_platform_list_users() from public, anon;
revoke all on function public.process_platform_integrity_checks() from public, anon;
revoke all on function public.process_platform_health() from public, anon;
revoke all on function public.process_platform_audit_list(integer,text) from public, anon;
grant execute on function public.process_platform_open() to authenticated;
grant execute on function public.process_platform_list_cabinets() to authenticated;
grant execute on function public.process_platform_list_users() to authenticated;
grant execute on function public.process_platform_integrity_checks() to authenticated;
grant execute on function public.process_platform_health() to authenticated;
grant execute on function public.process_platform_audit_list(integer,text) to authenticated;
