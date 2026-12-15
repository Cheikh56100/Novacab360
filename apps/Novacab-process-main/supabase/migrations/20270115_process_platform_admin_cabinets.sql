-- NOVACAB PROCESS 0.6.237 — Administration additive des cabinets
-- N'ajoute aucune colonne aux tables métier et ne modifie aucune policy existante.
-- La suspension des cabinets n'est volontairement pas incluse ici : elle nécessite
-- une protection cohérente de toutes les voies d'accès directes et des sessions.

create or replace function public.process_platform_admin_list_cabinets()
returns table (
  portefeuille_id text,
  nom text,
  domaine text,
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
  values (auth.uid(), 'platform.admin.cabinets.list', 'cabinets', '{}'::jsonb);

  return query
    with team_counts as (
      select t.portefeuille_id::text as pid,
        count(*) filter (where lower(coalesce(t.statut,'actif')) in ('actif','active'))::bigint as active_members,
        max(u.last_sign_in_at) as last_seen
      from public.team t
      left join auth.users u on u.id = t.auth_user_id
      group by t.portefeuille_id
    ), client_counts as (
      select c.portefeuille_id::text as pid,
        count(*) filter (
          where lower(coalesce(c.data->>'statutDossier','actif')) in ('actif','active')
            and coalesce(c.data->'corbeilleDossier','false'::jsonb) not in ('true'::jsonb,'{}'::jsonb)
            and coalesce(c.data->'archiveDossier','false'::jsonb) not in ('true'::jsonb,'{}'::jsonb)
        )::bigint as active_clients,
        count(*) filter (
          where coalesce(
            nullif(trim(c.data->>'collaborateur_id'),''), nullif(trim(c.data->>'responsable_id'),''),
            nullif(trim(c.data->>'responsableId'),''), nullif(trim(c.data->>'expert_id'),''),
            nullif(trim(c.data->>'chefMission_id'),''), nullif(trim(c.data->>'collaborateurAssistant_id'),''),
            nullif(trim(c.data->>'collab'),''), nullif(trim(c.data->>'expert'),''),
            nullif(trim(c.data->>'chefMission'),''), nullif(trim(c.data->>'collaborateurAssistant'),'')
          ) is null
        )::bigint as unassigned
      from public.clients c group by c.portefeuille_id
    )
    select p.id, p.nom, p.domaine,
      coalesce(tc.active_members,0), coalesce(cc.active_clients,0),
      coalesce(cc.unassigned,0), tc.last_seen
    from public.portefeuilles p
    left join team_counts tc on tc.pid = p.id
    left join client_counts cc on cc.pid = p.id
    order by lower(p.nom), p.id;
end;
$$;

create or replace function public.process_platform_create_cabinet(
  p_nom text,
  p_domaine text default null
)
returns table (portefeuille_id text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id text;
  v_nom text := nullif(trim(coalesce(p_nom,'')), '');
  v_domaine text := nullif(lower(trim(coalesce(p_domaine,''))), '');
begin
  perform public.process_platform_assert_owner();
  if v_nom is null or char_length(v_nom) > 160 then
    raise exception 'Le nom du cabinet est obligatoire (160 caractères maximum).' using errcode = '22023';
  end if;
  if v_domaine is not null and char_length(v_domaine) > 180 then
    raise exception 'Le domaine ne peut pas dépasser 180 caractères.' using errcode = '22023';
  end if;
  if v_domaine is not null and exists (
    select 1 from public.portefeuilles p where lower(trim(p.domaine)) = v_domaine
  ) then
    raise exception 'Ce domaine est déjà associé à un cabinet.' using errcode = '23505';
  end if;

  v_id := gen_random_uuid()::text;
  insert into public.portefeuilles(id, nom, domaine)
  values (v_id, v_nom, v_domaine);
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.admin.cabinet.create', v_id,
    jsonb_build_object('nom', v_nom, 'domaine', v_domaine));
  return query select v_id;
end;
$$;

create or replace function public.process_platform_update_cabinet(
  p_portefeuille_id text,
  p_nom text,
  p_domaine text default null
)
returns table (portefeuille_id text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nom text := nullif(trim(coalesce(p_nom,'')), '');
  v_domaine text := nullif(lower(trim(coalesce(p_domaine,''))), '');
begin
  perform public.process_platform_assert_owner();
  if nullif(trim(coalesce(p_portefeuille_id,'')), '') is null then
    raise exception 'Identifiant du cabinet manquant.' using errcode = '22023';
  end if;
  if v_nom is null or char_length(v_nom) > 160 then
    raise exception 'Le nom du cabinet est obligatoire (160 caractères maximum).' using errcode = '22023';
  end if;
  if v_domaine is not null and char_length(v_domaine) > 180 then
    raise exception 'Le domaine ne peut pas dépasser 180 caractères.' using errcode = '22023';
  end if;
  if v_domaine is not null and exists (
    select 1 from public.portefeuilles p
    where lower(trim(p.domaine)) = v_domaine and p.id <> p_portefeuille_id
  ) then
    raise exception 'Ce domaine est déjà associé à un autre cabinet.' using errcode = '23505';
  end if;

  update public.portefeuilles p
  set nom = v_nom, domaine = v_domaine
  where p.id = p_portefeuille_id;
  if not found then
    raise exception 'Cabinet introuvable.' using errcode = 'P0002';
  end if;
  insert into public.process_platform_audit_log(user_id, action, cible, detail)
  values (auth.uid(), 'platform.admin.cabinet.update', p_portefeuille_id,
    jsonb_build_object('nom', v_nom, 'domaine', v_domaine));
  return query select p_portefeuille_id;
end;
$$;

revoke all on function public.process_platform_admin_list_cabinets() from public, anon;
revoke all on function public.process_platform_create_cabinet(text,text) from public, anon;
revoke all on function public.process_platform_update_cabinet(text,text,text) from public, anon;
grant execute on function public.process_platform_admin_list_cabinets() to authenticated;
grant execute on function public.process_platform_create_cabinet(text,text) to authenticated;
grant execute on function public.process_platform_update_cabinet(text,text,text) to authenticated;
