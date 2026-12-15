-- POP partagées entre Novacab Process et Novacab Compta. À exécuter une seule fois sur le projet Supabase commun.
create table if not exists public.novacab_pops (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(trim(title)) between 1 and 140),
 message text not null check (char_length(trim(message)) between 1 and 5000),
 category text not null default 'Information' check (category in ('Information','Échéance','Vigilance','Procédure','Urgence')),
 priority text not null default 'normal' check (priority in ('normal','important','urgent')),
 expires_at timestamptz,
 requires_ack boolean not null default false,
 author_id uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists novacab_pops_active_idx on public.novacab_pops(created_at desc) where expires_at is null;
create table if not exists public.novacab_pop_acknowledgements (
 id uuid primary key default gen_random_uuid(),
 pop_id uuid not null references public.novacab_pops(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 acknowledged_at timestamptz not null default now(),
 unique(pop_id,user_id)
);
create index if not exists novacab_pop_ack_pop_idx on public.novacab_pop_acknowledgements(pop_id);
alter table public.novacab_pops enable row level security;
alter table public.novacab_pop_acknowledgements enable row level security;
drop policy if exists "POP visible aux utilisateurs authentifiés" on public.novacab_pops;
create policy "POP visible aux utilisateurs authentifiés" on public.novacab_pops for select to authenticated using (true);
drop policy if exists "POP publiable par utilisateur authentifié" on public.novacab_pops;
create policy "POP publiable par utilisateur authentifié" on public.novacab_pops for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "POP modifiable par auteur" on public.novacab_pops;
create policy "POP modifiable par auteur" on public.novacab_pops for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists "POP supprimable par auteur" on public.novacab_pops;
create policy "POP supprimable par auteur" on public.novacab_pops for delete to authenticated using (author_id = auth.uid());
drop policy if exists "Lectures POP visibles" on public.novacab_pop_acknowledgements;
create policy "Lectures POP visibles" on public.novacab_pop_acknowledgements for select to authenticated using (true);
drop policy if exists "Prise de connaissance personnelle" on public.novacab_pop_acknowledgements;
create policy "Prise de connaissance personnelle" on public.novacab_pop_acknowledgements for insert to authenticated with check (user_id = auth.uid());
comment on table public.novacab_pops is 'Informations POP partagées entre Novacab Process et Novacab Compta';
comment on table public.novacab_pop_acknowledgements is 'Prises de connaissance des POP';
