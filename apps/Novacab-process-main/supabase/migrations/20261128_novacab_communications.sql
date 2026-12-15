-- Novacab Communications shared data model (same Supabase project for Process and Compta)
create table if not exists public.novacab_communications (
 id uuid primary key default gen_random_uuid(),
 portefeuille_id text not null,
 client_id text not null,
 client_name text not null,
 template_name text not null,
 recipient text,
 cc text,
 subject text not null,
 body text not null,
 status text not null default 'draft' check (status in ('draft','opened','sent','reply_received','cancelled')),
 author_id uuid not null references auth.users(id),
 author_name text,
 sent_at timestamptz,
 app_source text not null default 'Novacab',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
-- Harmonise le type avec public.team.portefeuille_id (stocke en texte dans Novacab).
alter table public.novacab_communications
  alter column portefeuille_id type text using portefeuille_id::text;
create index if not exists novacab_communications_portfolio_created_idx on public.novacab_communications(portefeuille_id,created_at desc);
create index if not exists novacab_communications_client_idx on public.novacab_communications(portefeuille_id,client_id,created_at desc);
alter table public.novacab_communications enable row level security;
drop policy if exists novacab_communications_select on public.novacab_communications;
drop policy if exists novacab_communications_insert on public.novacab_communications;
drop policy if exists novacab_communications_update on public.novacab_communications;
create policy novacab_communications_select on public.novacab_communications for select to authenticated using (
 exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id::text=novacab_communications.portefeuille_id))
);
create policy novacab_communications_insert on public.novacab_communications for insert to authenticated with check (
 author_id=auth.uid() and exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id::text=novacab_communications.portefeuille_id))
);
create policy novacab_communications_update on public.novacab_communications for update to authenticated using (
 exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id::text=novacab_communications.portefeuille_id))
) with check (
 exists(select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif' and (t.role='super_admin' or t.portefeuille_id::text=novacab_communications.portefeuille_id))
);
revoke all on public.novacab_communications from anon;
grant select,insert,update on public.novacab_communications to authenticated;
