-- Stubs minimaux de l'environnement Supabase (rôles, auth.uid(), tables Novacab team/clients) pour tester les migrations sur un Postgres local.
-- NE PAS exécuter sur un projet Supabase réel.
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true),'')::uuid $$;
grant usage on schema public, auth to anon, authenticated;
create table public.team (id serial primary key, auth_user_id uuid, nom text, role text, roles jsonb default '[]', portefeuille_id text, statut text default 'actif');
create table public.clients (id serial primary key, portefeuille_id text, data jsonb);
grant select on public.team, public.clients to authenticated;
