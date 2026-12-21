-- NOVACAB 360 — nouveaux logiciels indépendants Suivi AGO et Suivi Avis.
insert into public.novacab_platform_families (slug,label,description,icon,sort_order,is_active)
values ('gestion-juridique','Gestion juridique','Assemblées annuelles et suivi des avis fiscaux.','scale',60,true)
on conflict (slug) do update set label=excluded.label,description=excluded.description,icon=excluded.icon,is_active=true,updated_at=now();

insert into public.novacab_platform_software (slug,family_slug,label,description,icon,launch_path,lifecycle_status,sort_order,is_active)
values
('suivi-ago','gestion-juridique','NOVACAB Suivi AGO','Pilotage autonome des assemblées générales ordinaires et formalités annuelles.','calendar-check','/suivi-ago/','available',70,true),
('suivi-avis','gestion-juridique','NOVACAB Suivi Avis','Suivi autonome des avis fiscaux, créances, AMR et actions à mener.','file-search','/suivi-avis/','available',80,true)
on conflict (slug) do update set family_slug=excluded.family_slug,label=excluded.label,description=excluded.description,icon=excluded.icon,launch_path=excluded.launch_path,lifecycle_status='available',is_active=true,updated_at=now();

insert into public.novacab_cabinet_software_access (portefeuille_id,software_slug,is_enabled)
select 'axe', slug, true from (values ('suivi-ago'),('suivi-avis')) as s(slug)
on conflict (portefeuille_id,software_slug) do update set is_enabled=true,updated_at=now();

-- Table transitoire, supprimée par la migration suivante : la persistance canonique
-- Suivi Avis est novacab_tax_notice_imports / novacab_tax_notice_records.
create table if not exists public.suivi_avis_imports (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  year text not null,
  fingerprint text not null,
  source_file text not null default '',
  payload jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (portefeuille_id, fingerprint)
);
create index if not exists suivi_avis_imports_portfolio_created_idx
  on public.suivi_avis_imports (portefeuille_id, created_at desc);
alter table public.suivi_avis_imports enable row level security;
create policy suivi_avis_imports_select on public.suivi_avis_imports for select to authenticated using (
  private.novacab_has_software_access('suivi-avis') and exists (
    select 1 from public.team t where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=suivi_avis_imports.portefeuille_id and t.statut in ('actif','active')
  )
);
create policy suivi_avis_imports_insert on public.suivi_avis_imports for insert to authenticated with check (
  private.novacab_has_software_access('suivi-avis') and created_by=(select auth.uid()) and exists (
    select 1 from public.team t where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=suivi_avis_imports.portefeuille_id and t.statut in ('actif','active')
  )
);
create policy suivi_avis_imports_update on public.suivi_avis_imports for update to authenticated using (
  private.novacab_has_software_access('suivi-avis') and exists (
    select 1 from public.team t where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=suivi_avis_imports.portefeuille_id and t.statut in ('actif','active')
  )
) with check (
  private.novacab_has_software_access('suivi-avis') and exists (
    select 1 from public.team t where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=suivi_avis_imports.portefeuille_id and t.statut in ('actif','active')
  )
);
create policy suivi_avis_imports_delete on public.suivi_avis_imports for delete to authenticated using (
  private.novacab_has_software_access('suivi-avis') and exists (
    select 1 from public.team t where t.auth_user_id=(select auth.uid())
      and t.portefeuille_id=suivi_avis_imports.portefeuille_id and t.statut in ('actif','active')
  )
);
revoke all on public.suivi_avis_imports from anon, public;
grant select, insert, update, delete on public.suivi_avis_imports to authenticated;
