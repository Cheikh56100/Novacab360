-- Espace de suivi confidentiel des déclarations de soupçon.
-- Séparé des opérations atypiques, non exporté dans les synthèses ordinaires.
-- Accès limité côté serveur aux experts, associés et administrateurs actifs.

create table if not exists public.lcbft_confidential_declarations (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  client_id text not null,
  internal_reference text not null check (length(trim(internal_reference)) between 2 and 100),
  declaration_date date,
  status text not null default 'preparation' check (status in ('preparation','transmise','cloturee')),
  responsible_user_id uuid not null default auth.uid(),
  secure_vault_reference text not null default '',
  restricted_note text not null default '',
  created_by_user_id uuid not null default auth.uid(),
  updated_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(secure_vault_reference) <= 500),
  check (length(restricted_note) <= 5000)
);
create index if not exists lcbft_confidential_declarations_case_idx
  on public.lcbft_confidential_declarations(case_id, declaration_date desc);

create table if not exists public.lcbft_confidential_declaration_history (
  id uuid primary key default gen_random_uuid(),
  declaration_id uuid not null references public.lcbft_confidential_declarations(id) on delete restrict,
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  action text not null check (action in ('created','updated')),
  snapshot jsonb not null,
  changed_by_user_id uuid not null default auth.uid(),
  changed_at timestamptz not null default now()
);
create index if not exists lcbft_confidential_declaration_history_case_idx
  on public.lcbft_confidential_declaration_history(case_id, changed_at desc);

alter table public.lcbft_confidential_declarations enable row level security;
alter table public.lcbft_confidential_declaration_history enable row level security;

-- Pas d'accès pour les rôles collaborateurs ordinaires, même dans le portefeuille.
drop policy if exists lcbft_confidential_declarations_select on public.lcbft_confidential_declarations;
create policy lcbft_confidential_declarations_select on public.lcbft_confidential_declarations
for select to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif')
  and exists (select 1 from public.lcbft_cases c where c.id=case_id and c.portefeuille_id=lcbft_confidential_declarations.portefeuille_id and c.client_id=lcbft_confidential_declarations.client_id)
);
drop policy if exists lcbft_confidential_declarations_insert on public.lcbft_confidential_declarations;
create policy lcbft_confidential_declarations_insert on public.lcbft_confidential_declarations
for insert to authenticated with check (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and created_by_user_id=auth.uid() and updated_by_user_id=auth.uid()
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif')
  and exists (select 1 from public.lcbft_cases c where c.id=case_id and c.portefeuille_id=lcbft_confidential_declarations.portefeuille_id and c.client_id=lcbft_confidential_declarations.client_id)
);
drop policy if exists lcbft_confidential_declarations_update on public.lcbft_confidential_declarations;
create policy lcbft_confidential_declarations_update on public.lcbft_confidential_declarations
for update to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif')
) with check (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and updated_by_user_id=auth.uid()
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif')
  and exists (select 1 from public.lcbft_cases c where c.id=case_id and c.portefeuille_id=lcbft_confidential_declarations.portefeuille_id and c.client_id=lcbft_confidential_declarations.client_id)
);

drop policy if exists lcbft_confidential_declaration_history_select on public.lcbft_confidential_declaration_history;
create policy lcbft_confidential_declaration_history_select on public.lcbft_confidential_declaration_history
for select to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif')
);
revoke all on public.lcbft_confidential_declarations from public, anon, authenticated;
revoke all on public.lcbft_confidential_declaration_history from public, anon, authenticated;
grant select, insert, update on public.lcbft_confidential_declarations to authenticated;
grant select on public.lcbft_confidential_declaration_history to authenticated;

create or replace function public.lcbft_confidential_declaration_touch() returns trigger
language plpgsql set search_path=public as $$
begin
  new.updated_at := now();
  return new;
end; $$;
create or replace function public.lcbft_confidential_declaration_audit() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' then
    if new.case_id is distinct from old.case_id
       or new.portefeuille_id is distinct from old.portefeuille_id
       or new.client_id is distinct from old.client_id
       or new.created_by_user_id is distinct from old.created_by_user_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Les rattachements et métadonnées de création sont immuables.';
    end if;
  end if;
  insert into public.lcbft_confidential_declaration_history
    (declaration_id,case_id,portefeuille_id,action,snapshot,changed_by_user_id)
  values (new.id,new.case_id,new.portefeuille_id,
    case when tg_op='INSERT' then 'created' else 'updated' end,
    to_jsonb(new),auth.uid());
  return new;
end; $$;
drop trigger if exists lcbft_confidential_declaration_touch_trigger on public.lcbft_confidential_declarations;
create trigger lcbft_confidential_declaration_touch_trigger before update on public.lcbft_confidential_declarations
for each row execute function public.lcbft_confidential_declaration_touch();
drop trigger if exists lcbft_confidential_declaration_audit_trigger on public.lcbft_confidential_declarations;
create trigger lcbft_confidential_declaration_audit_trigger after insert or update on public.lcbft_confidential_declarations
for each row execute function public.lcbft_confidential_declaration_audit();
revoke all on function public.lcbft_confidential_declaration_touch() from public, anon;
revoke all on function public.lcbft_confidential_declaration_audit() from public, anon;
