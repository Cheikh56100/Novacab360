-- Novacab Compta 0.1.8 — droits communs et coffre chiffré côté serveur.
-- À appliquer après la migration 0.1.7, après sauvegarde et validation en préproduction.
begin;

-- Les anciens champs restent temporairement disponibles pour la migration des coffres 0.1.7.
alter table public.client_access_vaults alter column kdf_salt drop not null;
alter table public.client_access_vaults alter column verifier_iv drop not null;
alter table public.client_access_vaults alter column verifier_ciphertext drop not null;
alter table public.client_access_vaults add column if not exists encryption_version integer not null default 1;

-- Suppression des contrôles de rôle : l'accès au dossier est l'unique périmètre d'autorisation.
drop policy if exists client_access_vaults_insert on public.client_access_vaults;
create policy client_access_vaults_insert on public.client_access_vaults
  for insert to authenticated
  with check (created_by = auth.uid() and updated_by = auth.uid()
    and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists client_access_vaults_update on public.client_access_vaults;
create policy client_access_vaults_update on public.client_access_vaults
  for update to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
  with check (updated_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists client_access_vaults_delete on public.client_access_vaults;
create policy client_access_vaults_delete on public.client_access_vaults
  for delete to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

drop policy if exists client_access_credentials_insert on public.client_access_credentials;
create policy client_access_credentials_insert on public.client_access_credentials
  for insert to authenticated
  with check (created_by = auth.uid() and updated_by = auth.uid()
    and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists client_access_credentials_update on public.client_access_credentials;
create policy client_access_credentials_update on public.client_access_credentials
  for update to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
  with check (updated_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists client_access_credentials_delete on public.client_access_credentials;
create policy client_access_credentials_delete on public.client_access_credentials
  for delete to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

drop policy if exists client_access_vault_audit_select on public.client_access_vault_audit;
create policy client_access_vault_audit_select on public.client_access_vault_audit
  for select to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

-- La fonction historique n'est supprimée qu'après retrait de toutes ses dépendances RLS.
drop function if exists public.novacab_vault_can_manage(text);

-- Les opérations de coffre restent accessibles uniquement aux utilisateurs authentifiés.
commit;
