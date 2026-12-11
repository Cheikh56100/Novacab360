-- Historisation append-only des modifications de la fiche de connaissance client LCB-FT.
-- Le journal conserve une photographie technique, lisible uniquement dans le portefeuille autorisé.
-- La vue Historique n'expose pas les données personnelles détaillées de cette photographie.

create table if not exists public.lcbft_knowledge_history (
  id uuid primary key default gen_random_uuid(),
  knowledge_id uuid not null references public.lcbft_client_knowledge(id) on delete restrict,
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  action text not null check (action in ('created','updated')),
  snapshot jsonb not null,
  changed_by_user_id uuid not null default auth.uid(),
  changed_at timestamptz not null default now()
);

create index if not exists lcbft_knowledge_history_case_idx
  on public.lcbft_knowledge_history(case_id, changed_at desc);

alter table public.lcbft_knowledge_history enable row level security;

drop policy if exists lcbft_knowledge_history_read on public.lcbft_knowledge_history;
create policy lcbft_knowledge_history_read on public.lcbft_knowledge_history
for select to authenticated
using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and exists (
    select 1 from public.lcbft_cases c
    where c.id = lcbft_knowledge_history.case_id
      and c.portefeuille_id = lcbft_knowledge_history.portefeuille_id
  )
);

revoke all on public.lcbft_knowledge_history from anon, authenticated;
grant select on public.lcbft_knowledge_history to authenticated;

create or replace function public.lcbft_knowledge_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.lcbft_knowledge_history(
    knowledge_id, case_id, portefeuille_id, action, snapshot, changed_by_user_id
  ) values (
    new.id,
    new.case_id,
    new.portefeuille_id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    to_jsonb(new),
    coalesce(new.updated_by_user_id, auth.uid())
  );
  return new;
end;
$$;

revoke all on function public.lcbft_knowledge_audit() from public, anon, authenticated;
drop trigger if exists lcbft_knowledge_audit_trigger on public.lcbft_client_knowledge;
create trigger lcbft_knowledge_audit_trigger
after insert or update on public.lcbft_client_knowledge
for each row execute function public.lcbft_knowledge_audit();
