-- Novacab Process 0.6.117 — suppression contrôlée avec archivage des dépendances Process.
-- Les traces activity_log sont conservées intégralement dans l'audit avant retrait du lien client.
-- Les suivis Process (dépôts de bilans et facturation électronique) sont archivés avant suppression.
-- Toute autre dépendance client_id continue de bloquer la suppression.

ALTER TABLE public.pilotage_client_deletion_audit
  ADD COLUMN IF NOT EXISTS dependency_records jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.pilotage_delete_client_permanently(p_client_id text, p_confirmation_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
declare
  v_actor public.team%rowtype;
  v_client public.clients%rowtype;
  v_roles text[];
  v_dependency record;
  v_count bigint;
  v_snapshot jsonb := '[]'::jsonb;
  v_blockers jsonb := '[]'::jsonb;
  v_dependency_records jsonb := '{}'::jsonb;
  v_rows jsonb := '[]'::jsonb;
  v_name text;
  v_document_paths text[] := ARRAY[]::text[];
begin
  if auth.uid() is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  select * into v_actor
  from public.team
  where auth_user_id = auth.uid() and coalesce(statut, 'actif') = 'actif'
  order by created_at asc limit 1;
  if not found then
    raise exception 'Membre Novacab actif introuvable' using errcode = '42501';
  end if;

  v_roles := array_remove(array[ v_actor.role ] || coalesce(v_actor.roles, array[]::text[]), null);
  if not (v_roles && array['expert','associe','admin','super_admin']::text[]) then
    raise exception 'Suppression réservée aux approbateurs habilités' using errcode = '42501';
  end if;

  select * into v_client from public.clients where id = p_client_id for update;
  if not found then
    raise exception 'Dossier Novacab introuvable' using errcode = 'P0002';
  end if;

  if not public.is_super_admin() and v_actor.portefeuille_id is distinct from v_client.portefeuille_id then
    raise exception 'Accès au portefeuille refusé' using errcode = '42501';
  end if;

  v_name := coalesce(nullif(btrim(v_client.data->>'nom'), ''), nullif(btrim(v_client.data->>'raisonSociale'), ''), p_client_id);
  if p_confirmation_name is null or lower(btrim(p_confirmation_name)) <> lower(v_name) then
    raise exception 'La confirmation doit reprendre exactement le nom du dossier : %', v_name using errcode = '22023';
  end if;

  -- Capturer les enregistrements dépendants dans l'audit avant toute suppression.
  -- activity_log est conservé comme trace d'audit (copie JSONB intégrale).
  if to_regclass('public.activity_log') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), ''[]''::jsonb) from public.activity_log x where x.client_id::text = $1'
      into v_rows using p_client_id;
    v_dependency_records := v_dependency_records || jsonb_build_object('public.activity_log', v_rows);
  end if;

  if to_regclass('public.pilotage_depots_bilans') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.pilotage_depots_bilans x where x.client_id::text = $1'
      into v_rows using p_client_id;
    v_dependency_records := v_dependency_records || jsonb_build_object('public.pilotage_depots_bilans', v_rows);

    if to_regclass('public.pilotage_depots_bilans_exercices') is not null then
      execute 'select coalesce(jsonb_agg(to_jsonb(e)), ''[]''::jsonb) from public.pilotage_depots_bilans_exercices e join public.pilotage_depots_bilans b on b.id = e.dossier_id where b.client_id::text = $1'
        into v_rows using p_client_id;
      v_dependency_records := v_dependency_records || jsonb_build_object('public.pilotage_depots_bilans_exercices', v_rows);
    end if;
  end if;

  if to_regclass('public.pilotage_fe_followup') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.pilotage_fe_followup x where x.client_id::text = $1'
      into v_rows using p_client_id;
    v_dependency_records := v_dependency_records || jsonb_build_object('public.pilotage_fe_followup', v_rows);
  end if;

  -- Inventaire dynamique de toutes les tables publiques possédant client_id.
  -- Seules les tables explicitement archivées ci-dessus et les documents sont nettoyées automatiquement.
  for v_dependency in
    select ns.nspname as schema_name, rel.relname as table_name, att.attname as column_name
    from pg_class rel
    join pg_namespace ns on ns.oid = rel.relnamespace
    join pg_attribute att on att.attrelid = rel.oid
    where ns.nspname = 'public'
      and rel.relkind in ('r','p')
      and att.attname = 'client_id'
      and att.attnum > 0
      and not att.attisdropped
      and rel.oid <> 'public.pilotage_client_deletion_audit'::regclass
    order by rel.relname
  loop
    execute format('select count(*) from %I.%I where %I::text = $1', v_dependency.schema_name, v_dependency.table_name, v_dependency.column_name)
      into v_count using p_client_id;
    v_snapshot := v_snapshot || jsonb_build_array(jsonb_build_object('table', v_dependency.schema_name || '.' || v_dependency.table_name, 'count', v_count));
    if v_count > 0 and v_dependency.table_name not in (
      'pilotage_client_documents', 'activity_log', 'pilotage_depots_bilans', 'pilotage_fe_followup'
    ) then
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('table', v_dependency.schema_name || '.' || v_dependency.table_name, 'count', v_count));
    end if;
  end loop;

  if jsonb_array_length(v_blockers) > 0 then
    raise exception 'Suppression bloquée : des données non archivables sont encore rattachées au dossier. Dépendances : %', v_blockers::text using errcode = '23503';
  end if;

  insert into public.pilotage_client_deletion_audit(
    client_id, client_name, portefeuille_id, siren, deleted_by, dependency_snapshot, dependency_records
  ) values (
    p_client_id, v_name, v_client.portefeuille_id, v_client.data->>'siren', auth.uid(), v_snapshot, v_dependency_records
  );

  -- Documents Process : suppression transactionnelle en base, puis fichiers Storage côté client.
  if to_regclass('public.pilotage_client_documents') is not null then
    execute 'select coalesce(array_agg(storage_path), ARRAY[]::text[]) from public.pilotage_client_documents where portefeuille_id = $1 and client_id = $2'
      into v_document_paths using v_client.portefeuille_id::text, p_client_id;
    execute 'delete from public.pilotage_client_documents where portefeuille_id = $1 and client_id = $2'
      using v_client.portefeuille_id::text, p_client_id;
  end if;

  -- Retirer les dépendances uniquement après leur archivage dans l'audit.
  if to_regclass('public.activity_log') is not null then
    execute 'delete from public.activity_log where client_id::text = $1' using p_client_id;
  end if;
  if to_regclass('public.pilotage_fe_followup') is not null then
    execute 'delete from public.pilotage_fe_followup where client_id::text = $1' using p_client_id;
  end if;
  if to_regclass('public.pilotage_depots_bilans') is not null then
    execute 'delete from public.pilotage_depots_bilans where client_id::text = $1' using p_client_id;
  end if;

  -- Le prospect d'origine est conservé pour l'historique, mais marqué comme dossier supprimé.
  update public.ldm_prospects
     set converted_client_id = null,
         opening_status = 'deleted',
         opening_note = left(concat_ws(E'\n', nullif(opening_note, ''), 'Dossier Novacab supprimé définitivement le ' || to_char(now(), 'DD/MM/YYYY')), 2000),
         updated_at = now()
   where converted_client_id = p_client_id;

  delete from public.clients where id = p_client_id;
  if not found then
    raise exception 'Le dossier n’a pas pu être supprimé';
  end if;

  return jsonb_build_object(
    'status', 'deleted',
    'client_id', p_client_id,
    'client_name', v_name,
    'deleted_at', now(),
    'documents_deleted', cardinality(v_document_paths),
    'storage_paths', to_jsonb(v_document_paths),
    'dependencies_checked', v_snapshot,
    'dependencies_archived', jsonb_build_object(
      'activity_log', jsonb_array_length(coalesce(v_dependency_records->'public.activity_log', '[]'::jsonb)),
      'pilotage_depots_bilans', jsonb_array_length(coalesce(v_dependency_records->'public.pilotage_depots_bilans', '[]'::jsonb)),
      'pilotage_fe_followup', jsonb_array_length(coalesce(v_dependency_records->'public.pilotage_fe_followup', '[]'::jsonb))
    )
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.pilotage_delete_client_permanently(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_delete_client_permanently(text, text) TO authenticated;
