-- Novacab Compta 0.1.7 — coffre des accès clients.
-- Les valeurs sensibles sont chiffrées côté navigateur avant INSERT/UPDATE.
-- Cette migration ne stocke aucune clé de chiffrement ni phrase secrète.
begin;

create or replace function public.novacab_vault_can_manage(p_portefeuille_id text)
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
          ('admin','super_admin','expert','directeur_mission','directeur_de_mission','associe','associé','direction','directeur')
        or exists (
          select 1
          from jsonb_array_elements_text(
            case when jsonb_typeof(to_jsonb(t.roles)) = 'array' then to_jsonb(t.roles) else '[]'::jsonb end
          ) r(role_name)
          where lower(regexp_replace(trim(r.role_name), '[ -]+', '_', 'g')) in
            ('admin','super_admin','expert','directeur_mission','directeur_de_mission','associe','associé','direction','directeur')
        )
      )
  );
$$;
revoke all on function public.novacab_vault_can_manage(text) from public, anon;
grant execute on function public.novacab_vault_can_manage(text) to authenticated;

create table if not exists public.client_access_vaults (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  kdf_salt text not null,
  verifier_iv text not null,
  verifier_ciphertext text not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_access_vaults_client_unique unique (client_id)
);
create index if not exists client_access_vaults_portfolio_idx on public.client_access_vaults(portefeuille_id, client_id);

create table if not exists public.client_access_credentials (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  category text not null check (category in ('comptabilite','banque','social','fiscal','autres')),
  ciphertext text not null,
  iv text not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists client_access_credentials_client_idx on public.client_access_credentials(portefeuille_id, client_id, updated_at desc);

create table if not exists public.client_access_vault_audit (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null,
  credential_id uuid null,
  created_at timestamptz not null default now()
);
create index if not exists client_access_vault_audit_client_idx on public.client_access_vault_audit(portefeuille_id, client_id, created_at desc);

-- Journal serveur des créations, modifications et suppressions d'identifiants.
create or replace function public.novacab_vault_log_credential_change()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    insert into public.client_access_vault_audit(portefeuille_id, client_id, actor_id, event_type, credential_id)
    values(new.portefeuille_id, new.client_id, coalesce(auth.uid(), new.created_by), 'credential.created', new.id);
    return new;
  elsif tg_op = 'UPDATE' then
    insert into public.client_access_vault_audit(portefeuille_id, client_id, actor_id, event_type, credential_id)
    values(new.portefeuille_id, new.client_id, coalesce(auth.uid(), new.updated_by), 'credential.updated', new.id);
    return new;
  else
    insert into public.client_access_vault_audit(portefeuille_id, client_id, actor_id, event_type, credential_id)
    values(old.portefeuille_id, old.client_id, coalesce(auth.uid(), old.updated_by), 'credential.deleted', old.id);
    return old;
  end if;
end;
$$;
revoke all on function public.novacab_vault_log_credential_change() from public, anon, authenticated;
drop trigger if exists trg_client_access_credentials_audit on public.client_access_credentials;
create trigger trg_client_access_credentials_audit after insert or update or delete on public.client_access_credentials
  for each row execute function public.novacab_vault_log_credential_change();

create or replace function public.novacab_vault_touch_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists trg_client_access_vaults_updated_at on public.client_access_vaults;
create trigger trg_client_access_vaults_updated_at before update on public.client_access_vaults
  for each row execute function public.novacab_vault_touch_updated_at();
drop trigger if exists trg_client_access_credentials_updated_at on public.client_access_credentials;
create trigger trg_client_access_credentials_updated_at before update on public.client_access_credentials
  for each row execute function public.novacab_vault_touch_updated_at();

alter table public.client_access_vaults enable row level security;
alter table public.client_access_credentials enable row level security;
alter table public.client_access_vault_audit enable row level security;

-- Tous les membres déjà autorisés sur la fiche peuvent consulter les métadonnées chiffrées.
drop policy if exists client_access_vaults_select on public.client_access_vaults;
create policy client_access_vaults_select on public.client_access_vaults
  for select to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists client_access_credentials_select on public.client_access_credentials;
create policy client_access_credentials_select on public.client_access_credentials
  for select to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

-- La création, la modification et la suppression sont réservées aux profils habilités.
drop policy if exists client_access_vaults_insert on public.client_access_vaults;
create policy client_access_vaults_insert on public.client_access_vaults
  for insert to authenticated
  with check (created_by = auth.uid() and updated_by = auth.uid()
    and public.pilotage_can_access_client_id(portefeuille_id, client_id)
    and public.novacab_vault_can_manage(portefeuille_id));
drop policy if exists client_access_vaults_update on public.client_access_vaults;
create policy client_access_vaults_update on public.client_access_vaults
  for update to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id) and public.novacab_vault_can_manage(portefeuille_id))
  with check (updated_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id) and public.novacab_vault_can_manage(portefeuille_id));
drop policy if exists client_access_vaults_delete on public.client_access_vaults;
create policy client_access_vaults_delete on public.client_access_vaults
  for delete to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id) and public.novacab_vault_can_manage(portefeuille_id));

drop policy if exists client_access_credentials_insert on public.client_access_credentials;
create policy client_access_credentials_insert on public.client_access_credentials
  for insert to authenticated
  with check (created_by = auth.uid() and updated_by = auth.uid()
    and public.pilotage_can_access_client_id(portefeuille_id, client_id)
    and public.novacab_vault_can_manage(portefeuille_id));
drop policy if exists client_access_credentials_update on public.client_access_credentials;
create policy client_access_credentials_update on public.client_access_credentials
  for update to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id) and public.novacab_vault_can_manage(portefeuille_id))
  with check (updated_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id) and public.novacab_vault_can_manage(portefeuille_id));
drop policy if exists client_access_credentials_delete on public.client_access_credentials;
create policy client_access_credentials_delete on public.client_access_credentials
  for delete to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id) and public.novacab_vault_can_manage(portefeuille_id));

-- Le journal est immuable : les membres autorisés peuvent ajouter leurs événements,
-- seuls les profils habilités peuvent consulter l'historique.
drop policy if exists client_access_vault_audit_insert on public.client_access_vault_audit;
create policy client_access_vault_audit_insert on public.client_access_vault_audit
  for insert to authenticated
  with check (actor_id = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists client_access_vault_audit_select on public.client_access_vault_audit;
create policy client_access_vault_audit_select on public.client_access_vault_audit
  for select to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id) and public.novacab_vault_can_manage(portefeuille_id));

revoke all on public.client_access_vaults, public.client_access_credentials, public.client_access_vault_audit from anon;
revoke all on public.client_access_vaults, public.client_access_credentials, public.client_access_vault_audit from authenticated;
grant select, insert, update, delete on public.client_access_vaults to authenticated;
grant select, insert, update, delete on public.client_access_credentials to authenticated;
grant select, insert on public.client_access_vault_audit to authenticated;

commit;
