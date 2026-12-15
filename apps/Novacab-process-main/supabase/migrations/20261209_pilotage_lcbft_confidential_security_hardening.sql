-- Correctifs de sécurité LCB-FT après diagnostic Supabase de recette.
-- À appliquer après 20261207_pilotage_lcbft_declarations_confidentielles.sql
-- et 20261208_pilotage_lcbft_confidential_access_log.sql.

-- 1) Lecture de l'historique : même périmètre dossier/client/portefeuille que la fiche.
drop policy if exists lcbft_confidential_declaration_history_select
  on public.lcbft_confidential_declaration_history;
create policy lcbft_confidential_declaration_history_select
on public.lcbft_confidential_declaration_history
for select to authenticated
using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
  )
  and exists (
    select 1 from public.lcbft_confidential_declarations d
    where d.id = declaration_id
      and d.case_id = lcbft_confidential_declaration_history.case_id
      and d.portefeuille_id = lcbft_confidential_declaration_history.portefeuille_id
  )
);

-- 2) Le contrôle de rattachement s'applique avant ET après une modification.
drop policy if exists lcbft_confidential_declarations_update
  on public.lcbft_confidential_declarations;
create policy lcbft_confidential_declarations_update
on public.lcbft_confidential_declarations
for update to authenticated
using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
  )
  and exists (
    select 1 from public.lcbft_cases c
    where c.id = lcbft_confidential_declarations.case_id
      and c.portefeuille_id = lcbft_confidential_declarations.portefeuille_id
      and c.client_id = lcbft_confidential_declarations.client_id
  )
)
with check (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and updated_by_user_id = auth.uid()
  and exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
  )
  and exists (
    select 1 from public.lcbft_cases c
    where c.id = lcbft_confidential_declarations.case_id
      and c.portefeuille_id = lcbft_confidential_declarations.portefeuille_id
      and c.client_id = lcbft_confidential_declarations.client_id
  )
);

-- 3) Les snapshots futurs ne conservent qu'une liste blanche de métadonnées.
-- Les notes et références de coffre restent dans la fiche, pas dans l'historique.
create or replace function public.lcbft_confidential_declaration_audit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if tg_op = 'UPDATE' then
    if new.case_id is distinct from old.case_id
       or new.portefeuille_id is distinct from old.portefeuille_id
       or new.client_id is distinct from old.client_id
       or new.created_by_user_id is distinct from old.created_by_user_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Les rattachements et métadonnées de création sont immuables.';
    end if;
  end if;

  insert into public.lcbft_confidential_declaration_history
    (declaration_id, case_id, portefeuille_id, action, snapshot, changed_by_user_id)
  values (
    new.id,
    new.case_id,
    new.portefeuille_id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    pg_catalog.jsonb_build_object(
      'id', new.id,
      'internal_reference', new.internal_reference,
      'declaration_date', new.declaration_date,
      'status', new.status,
      'responsible_user_id', new.responsible_user_id,
      'created_by_user_id', new.created_by_user_id,
      'updated_by_user_id', new.updated_by_user_id,
      'created_at', new.created_at,
      'updated_at', new.updated_at
    ),
    auth.uid()
  );
  return new;
end;
$function$;

-- Purge rétroactive des champs sensibles des instantanés déjà constitués.
update public.lcbft_confidential_declaration_history
set snapshot = snapshot - array['restricted_note', 'secure_vault_reference']::text[]
where snapshot ?| array['restricted_note', 'secure_vault_reference'];

-- 4) Les fonctions de trigger ne sont pas des RPC : aucun rôle API ne les appelle directement.
revoke all on function public.lcbft_confidential_declaration_audit() from public, anon, authenticated;
revoke all on function public.lcbft_confidential_declaration_touch() from public, anon, authenticated;

-- 5) Durcissement de la RPC de journalisation des consultations.
create or replace function public.lcbft_log_confidential_declaration_access(
  p_case_id uuid,
  p_action text default 'open_space'
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_portefeuille_id text;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise.' using errcode = '42501';
  end if;
  if p_action not in ('open_space', 'read_history') then
    raise exception 'Action de consultation invalide.' using errcode = '22023';
  end if;
  if not (coalesce(public.pilotage_my_roles(), array[]::text[]) && array['expert','associe','admin','super_admin'])
     or not exists (
       select 1 from public.team t
       where t.auth_user_id = auth.uid()
         and coalesce(t.statut, 'actif') = 'actif'
     ) then
    raise exception 'Accès confidentiel non autorisé.' using errcode = '42501';
  end if;
  select c.portefeuille_id into v_portefeuille_id
  from public.lcbft_cases c
  where c.id = p_case_id
    and c.portefeuille_id = public.pilotage_my_portefeuille();
  if v_portefeuille_id is null then
    raise exception 'Dossier inaccessible.' using errcode = '42501';
  end if;
  insert into public.lcbft_confidential_declaration_access_log
    (case_id, portefeuille_id, actor_user_id, action)
  values (p_case_id, v_portefeuille_id, auth.uid(), p_action)
  returning id into v_id;
  return v_id;
end;
$function$;
revoke all on function public.lcbft_log_confidential_declaration_access(uuid, text) from public, anon;
revoke all on function public.lcbft_log_confidential_declaration_access(uuid, text) from authenticated;
grant execute on function public.lcbft_log_confidential_declaration_access(uuid, text) to authenticated;

-- La consultation du journal est limitée aux dossiers du portefeuille courant.
drop policy if exists lcbft_confidential_access_log_select
  on public.lcbft_confidential_declaration_access_log;
create policy lcbft_confidential_access_log_select
on public.lcbft_confidential_declaration_access_log
for select to authenticated
using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and coalesce(t.statut, 'actif') = 'actif'
  )
  and exists (
    select 1 from public.lcbft_cases c
    where c.id = lcbft_confidential_declaration_access_log.case_id
      and c.portefeuille_id = lcbft_confidential_declaration_access_log.portefeuille_id
  )
);
