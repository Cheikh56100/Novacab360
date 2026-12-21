create table if not exists public.ldm_quote_templates (
 id uuid primary key default gen_random_uuid(),
 portefeuille_id text not null references public.portefeuilles(id),
 name text not null check(length(trim(name))>0),
 description text not null default '',
 template_snapshot jsonb not null default '{}'::jsonb,
 is_default boolean not null default false,
 active boolean not null default true,
 created_by_user_id uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(portefeuille_id,name)
);
create index if not exists ldm_quote_templates_portfolio_idx on public.ldm_quote_templates(portefeuille_id,active,name);
alter table public.ldm_quote_templates enable row level security;
create policy ldm_quote_templates_read on public.ldm_quote_templates for select to authenticated using (is_super_admin() or portefeuille_id=pilotage_my_portefeuille());
create policy ldm_quote_templates_insert on public.ldm_quote_templates for insert to authenticated with check (created_by_user_id=(select auth.uid()) and (is_super_admin() or portefeuille_id=pilotage_my_portefeuille()));
create policy ldm_quote_templates_update on public.ldm_quote_templates for update to authenticated using (is_super_admin() or portefeuille_id=pilotage_my_portefeuille()) with check (is_super_admin() or portefeuille_id=pilotage_my_portefeuille());
create policy ldm_quote_templates_delete on public.ldm_quote_templates for delete to authenticated using (is_super_admin() or portefeuille_id=pilotage_my_portefeuille());
revoke all on public.ldm_quote_templates from anon;
grant select,insert,update,delete on public.ldm_quote_templates to authenticated;
