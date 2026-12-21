create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.novacab_platform_families (
  slug text primary key,
  label text not null,
  description text not null default '',
  icon text not null default 'layout-grid',
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint novacab_platform_families_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$')
);

create table if not exists public.novacab_platform_software (
  slug text primary key,
  family_slug text not null references public.novacab_platform_families(slug) on update cascade on delete restrict,
  label text not null,
  description text not null default '',
  icon text not null default 'app-window',
  launch_path text,
  lifecycle_status text not null default 'planned',
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint novacab_platform_software_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  constraint novacab_platform_software_lifecycle check (lifecycle_status in ('available','planned','coming_soon','retired'))
);

create table if not exists public.novacab_cabinet_software_access (
  portefeuille_id text not null references public.portefeuilles(id) on delete cascade,
  software_slug text not null references public.novacab_platform_software(slug) on update cascade on delete restrict,
  is_enabled boolean not null default false,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (portefeuille_id, software_slug)
);

create table if not exists public.novacab_team_software_access (
  team_id text not null references public.team(id) on delete cascade,
  software_slug text not null references public.novacab_platform_software(slug) on update cascade on delete restrict,
  is_enabled boolean not null default true,
  permissions jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (team_id, software_slug),
  constraint novacab_team_software_permissions_object check (jsonb_typeof(permissions) = 'object')
);

create index if not exists novacab_cabinet_software_access_enabled_idx on public.novacab_cabinet_software_access(portefeuille_id, software_slug) where is_enabled = true;
create index if not exists novacab_team_software_access_enabled_idx on public.novacab_team_software_access(team_id, software_slug) where is_enabled = true;

insert into public.novacab_platform_families(slug,label,description,icon,sort_order)
values
 ('gestion-comptable','Gestion comptable','Production comptable, fiscalité et suivi des dossiers.','calculator',10),
 ('gestion-financiere','Gestion financière','Encaissements, règlements et suivi financier.','wallet',20),
 ('solutions-bancaires','Solutions bancaires','Lecture, préparation et conversion des relevés bancaires.','landmark',30),
 ('automatisation','Automatisation','Automatisation des opérations et contrôles comptables.','bot',40),
 ('gestion-documentaire','Gestion documentaire','Classement, centralisation et suivi des documents.','folder-open',50)
on conflict (slug) do update set label=excluded.label, description=excluded.description, icon=excluded.icon, sort_order=excluded.sort_order, is_active=true, updated_at=now();

insert into public.novacab_platform_software(slug,family_slug,label,description,icon,launch_path,lifecycle_status,sort_order)
values
 ('novacab-process','gestion-comptable','NOVACAB Process','Pilotage du cabinet, dossiers et organisation.','briefcase-business','/process/','available',10),
 ('novacab-compta','gestion-comptable','NOVACAB Compta','Comptabilité, fiscalité et production des dossiers.','calculator','/compta/','available',20),
 ('encaissement','gestion-financiere','Encaissement','Suivi des règlements et des encaissements.','wallet',null,'planned',10),
 ('ofx-bridge','solutions-bancaires','OFX Bridge','Lecture des relevés bancaires et conversion OFX / Excel.','landmark','/ofx-bridge/','available',10),
 ('auto-saisie','automatisation','NOVACAB Auto-Saisie','Automatisation supervisée des imputations bancaires.','bot',null,'planned',10),
 ('revision','automatisation','NOVACAB Révision','Contrôle des comptes et détection des anomalies.','clipboard-check',null,'planned',20),
 ('paperasse','gestion-documentaire','Paperasse','Gestion et centralisation documentaire.','folder-open',null,'planned',10)
on conflict (slug) do update set family_slug=excluded.family_slug, label=excluded.label, description=excluded.description, icon=excluded.icon, launch_path=excluded.launch_path, lifecycle_status=excluded.lifecycle_status, sort_order=excluded.sort_order, is_active=true, updated_at=now();

create or replace function private.novacab_is_super_admin()
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth, private
as $$ select coalesce(public.is_super_admin(), false); $$;

create or replace function private.novacab_is_cabinet_member(p_portefeuille_id text)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth, private
as $$
 select exists (select 1 from public.team t where t.auth_user_id=(select auth.uid()) and lower(coalesce(t.statut,'actif'))='actif' and t.portefeuille_id=p_portefeuille_id);
$$;

create or replace function private.novacab_is_cabinet_admin(p_portefeuille_id text)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth, private
as $$
 select private.novacab_is_super_admin() or exists (
  select 1 from public.team t where t.auth_user_id=(select auth.uid()) and lower(coalesce(t.statut,'actif'))='actif' and t.portefeuille_id=p_portefeuille_id and lower(coalesce(t.role,''))='admin'
 );
$$;

create or replace function private.novacab_has_software_access(p_software_slug text)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, auth, private
as $$
 select private.novacab_is_super_admin() or exists (
  select 1 from public.team t
  join public.novacab_cabinet_software_access ca on ca.portefeuille_id=t.portefeuille_id and ca.software_slug=p_software_slug and ca.is_enabled=true
  left join public.novacab_team_software_access ta on ta.team_id=t.id and ta.software_slug=p_software_slug
  where t.auth_user_id=(select auth.uid()) and lower(coalesce(t.statut,'actif'))='actif' and coalesce(ta.is_enabled,true)=true
 );
$$;

revoke all on function private.novacab_is_super_admin() from public, anon;
revoke all on function private.novacab_is_cabinet_member(text) from public, anon;
revoke all on function private.novacab_is_cabinet_admin(text) from public, anon;
revoke all on function private.novacab_has_software_access(text) from public, anon;
grant execute on function private.novacab_is_super_admin() to authenticated;
grant execute on function private.novacab_is_cabinet_member(text) to authenticated;
grant execute on function private.novacab_is_cabinet_admin(text) to authenticated;
grant execute on function private.novacab_has_software_access(text) to authenticated;

alter table public.novacab_platform_families enable row level security;
alter table public.novacab_platform_software enable row level security;
alter table public.novacab_cabinet_software_access enable row level security;
alter table public.novacab_team_software_access enable row level security;

drop policy if exists novacab_platform_families_read on public.novacab_platform_families;
create policy novacab_platform_families_read on public.novacab_platform_families for select to authenticated using (is_active or private.novacab_is_super_admin());
drop policy if exists novacab_platform_families_insert on public.novacab_platform_families;
create policy novacab_platform_families_insert on public.novacab_platform_families for insert to authenticated with check (private.novacab_is_super_admin());
drop policy if exists novacab_platform_families_update on public.novacab_platform_families;
create policy novacab_platform_families_update on public.novacab_platform_families for update to authenticated using (private.novacab_is_super_admin()) with check (private.novacab_is_super_admin());
drop policy if exists novacab_platform_families_delete on public.novacab_platform_families;
create policy novacab_platform_families_delete on public.novacab_platform_families for delete to authenticated using (private.novacab_is_super_admin());

drop policy if exists novacab_platform_software_read on public.novacab_platform_software;
create policy novacab_platform_software_read on public.novacab_platform_software for select to authenticated using (is_active or private.novacab_is_super_admin());
drop policy if exists novacab_platform_software_insert on public.novacab_platform_software;
create policy novacab_platform_software_insert on public.novacab_platform_software for insert to authenticated with check (private.novacab_is_super_admin());
drop policy if exists novacab_platform_software_update on public.novacab_platform_software;
create policy novacab_platform_software_update on public.novacab_platform_software for update to authenticated using (private.novacab_is_super_admin()) with check (private.novacab_is_super_admin());
drop policy if exists novacab_platform_software_delete on public.novacab_platform_software;
create policy novacab_platform_software_delete on public.novacab_platform_software for delete to authenticated using (private.novacab_is_super_admin());

drop policy if exists novacab_cabinet_software_access_read on public.novacab_cabinet_software_access;
create policy novacab_cabinet_software_access_read on public.novacab_cabinet_software_access for select to authenticated using (private.novacab_is_super_admin() or private.novacab_is_cabinet_member(portefeuille_id));
drop policy if exists novacab_cabinet_software_access_insert on public.novacab_cabinet_software_access;
create policy novacab_cabinet_software_access_insert on public.novacab_cabinet_software_access for insert to authenticated with check (private.novacab_is_super_admin());
drop policy if exists novacab_cabinet_software_access_update on public.novacab_cabinet_software_access;
create policy novacab_cabinet_software_access_update on public.novacab_cabinet_software_access for update to authenticated using (private.novacab_is_super_admin()) with check (private.novacab_is_super_admin());
drop policy if exists novacab_cabinet_software_access_delete on public.novacab_cabinet_software_access;
create policy novacab_cabinet_software_access_delete on public.novacab_cabinet_software_access for delete to authenticated using (private.novacab_is_super_admin());

drop policy if exists novacab_team_software_access_read on public.novacab_team_software_access;
create policy novacab_team_software_access_read on public.novacab_team_software_access for select to authenticated using (
 private.novacab_is_super_admin() or exists (
  select 1 from public.team t where t.id=team_id and lower(coalesce(t.statut,'actif'))='actif'
  and (t.auth_user_id=(select auth.uid()) or private.novacab_is_cabinet_admin(t.portefeuille_id))
 )
);
drop policy if exists novacab_team_software_access_insert on public.novacab_team_software_access;
create policy novacab_team_software_access_insert on public.novacab_team_software_access for insert to authenticated with check (
 exists (
  select 1 from public.team t
  join public.novacab_cabinet_software_access ca on ca.portefeuille_id=t.portefeuille_id and ca.software_slug=ca.software_slug and ca.is_enabled=true
  where t.id=team_id and lower(coalesce(t.statut,'actif'))='actif' and private.novacab_is_cabinet_admin(t.portefeuille_id)
 )
);
drop policy if exists novacab_team_software_access_update on public.novacab_team_software_access;
create policy novacab_team_software_access_update on public.novacab_team_software_access for update to authenticated using (
 exists (select 1 from public.team t where t.id=team_id and private.novacab_is_cabinet_admin(t.portefeuille_id))
) with check (
 exists (
  select 1 from public.team t
  join public.novacab_cabinet_software_access ca on ca.portefeuille_id=t.portefeuille_id and ca.software_slug=ca.software_slug and ca.is_enabled=true
  where t.id=team_id and private.novacab_is_cabinet_admin(t.portefeuille_id)
 )
);
drop policy if exists novacab_team_software_access_delete on public.novacab_team_software_access;
create policy novacab_team_software_access_delete on public.novacab_team_software_access for delete to authenticated using (
 exists (select 1 from public.team t where t.id=team_id and private.novacab_is_cabinet_admin(t.portefeuille_id))
);

grant select on public.novacab_platform_families, public.novacab_platform_software to authenticated;
grant select, insert, update, delete on public.novacab_cabinet_software_access to authenticated;
grant select, insert, update, delete on public.novacab_team_software_access to authenticated;

insert into public.novacab_cabinet_software_access(portefeuille_id,software_slug,is_enabled,granted_by)
select cs.portefeuille_id, products.software_slug, true, null
from public.cabinet_subscriptions cs
cross join (values ('novacab-process'),('novacab-compta'),('ofx-bridge')) as products(software_slug)
where cs.status in ('active','trialing')
on conflict (portefeuille_id,software_slug) do nothing;
