-- Fermeture personnelle des POP : fermer une fenêtre ne supprime pas l'annonce partagée.
-- À exécuter une seule fois sur le projet Supabase commun Process / Compta.
create table if not exists public.novacab_pop_dismissals (
  pop_id uuid not null references public.novacab_pops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  dismissed_at timestamptz not null default now(),
  primary key (pop_id, user_id)
);
create index if not exists novacab_pop_dismissals_user_idx
  on public.novacab_pop_dismissals(user_id, dismissed_at desc);

alter table public.novacab_pop_dismissals enable row level security;
drop policy if exists "Fermeture POP personnelle visible" on public.novacab_pop_dismissals;
create policy "Fermeture POP personnelle visible"
  on public.novacab_pop_dismissals for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "Fermeture POP personnelle enregistrable" on public.novacab_pop_dismissals;
create policy "Fermeture POP personnelle enregistrable"
  on public.novacab_pop_dismissals for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "Fermeture POP personnelle actualisable" on public.novacab_pop_dismissals;
create policy "Fermeture POP personnelle actualisable"
  on public.novacab_pop_dismissals for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
comment on table public.novacab_pop_dismissals is 'Fermeture individuelle des fenêtres POP; les annonces restent dans le centre POP';

-- Active le canal temps réel pour les nouvelles publications et modifications POP.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'novacab_pops'
     ) then
    alter publication supabase_realtime add table public.novacab_pops;
  end if;
end $$;
