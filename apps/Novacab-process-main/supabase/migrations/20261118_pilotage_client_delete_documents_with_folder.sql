-- Suppression définitive contrôlée des dossiers Novacab depuis Novacab Process.
-- Les documents du dossier et leurs fichiers sont supprimés avec le dossier. Les autres dépendances restent bloquantes.

CREATE TABLE IF NOT EXISTS public.pilotage_client_deletion_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL,
  client_name text NOT NULL,
  portefeuille_id text,
  siren text,
  deleted_by uuid NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  dependency_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb
);

ALTER TABLE public.pilotage_client_deletion_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilotage_client_deletion_audit FROM anon, authenticated;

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

  -- Inventaire dynamique de toutes les tables publiques possédant une colonne client_id.
  -- Plus large que les seules clés étrangères : protège aussi les tables Process
  -- qui stockent un client_id sans contrainte FK.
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
    if v_count > 0 and v_dependency.table_name <> 'pilotage_client_documents' then
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('table', v_dependency.schema_name || '.' || v_dependency.table_name, 'count', v_count));
    end if;
  end loop;

  if jsonb_array_length(v_blockers) > 0 then
    raise exception 'Suppression bloquée : des données sont encore rattachées au dossier. Dépendances : %', v_blockers::text using errcode = '23503';
  end if;

  insert into public.pilotage_client_deletion_audit(client_id, client_name, portefeuille_id, siren, deleted_by, dependency_snapshot)
  values (p_client_id, v_name, v_client.portefeuille_id, v_client.data->>'siren', auth.uid(), v_snapshot);

  -- Les chemins sont retournés au client afin que Storage supprime les fichiers physiques
  -- après validation transactionnelle de la suppression du dossier.
  select coalesce(array_agg(storage_path), ARRAY[]::text[]) into v_document_paths
    from public.pilotage_client_documents
   where portefeuille_id = v_client.portefeuille_id::text and client_id = p_client_id;

  delete from public.pilotage_client_documents
   where portefeuille_id = v_client.portefeuille_id::text and client_id = p_client_id;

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

  return jsonb_build_object('status', 'deleted', 'client_id', p_client_id, 'client_name', v_name, 'deleted_at', now(), 'documents_deleted', cardinality(v_document_paths), 'storage_paths', to_jsonb(v_document_paths), 'dependencies_checked', v_snapshot);
end;
$function$;

REVOKE ALL ON FUNCTION public.pilotage_delete_client_permanently(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pilotage_delete_client_permanently(text, text) TO authenticated;


-- Autorise uniquement l'ancien membre ayant déclenché la suppression à nettoyer
-- les objets Storage du dossier après que la ligne client a disparu.
create or replace function public.pilotage_can_delete_client_storage(p_portefeuille_id text, p_client_id text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select exists (
    select 1 from public.pilotage_client_deletion_audit a
    where a.portefeuille_id = p_portefeuille_id
      and a.client_id = p_client_id
      and a.deleted_by = auth.uid()
      and a.deleted_at > now() - interval '30 minutes'
  );
$function$;
revoke all on function public.pilotage_can_delete_client_storage(text, text) from public, anon;
grant execute on function public.pilotage_can_delete_client_storage(text, text) to authenticated;

drop policy if exists pilotage_client_docs_storage_delete on storage.objects;
create policy pilotage_client_docs_storage_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'pilotage-client-documents'
  and (
    (exists(select 1 from public.team t where t.auth_user_id=auth.uid()
      and coalesce(t.statut,'actif')='actif' and t.portefeuille_id=(storage.foldername(name))[1])
     and exists(select 1 from public.clients c where c.id::text=(storage.foldername(name))[2]
       and c.portefeuille_id::text=(storage.foldername(name))[1]))
    or public.pilotage_can_delete_client_storage((storage.foldername(name))[1], (storage.foldername(name))[2])
  )
);
