-- Journal des consultations de l’espace confidentiel LCB-FT.
-- Aucun contenu de déclaration ni référence de coffre-fort n’est recopié dans ce journal.
create table if not exists public.lcbft_confidential_declaration_access_log (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  actor_user_id uuid not null default auth.uid(),
  action text not null check (action in ('open_space','read_history')),
  accessed_at timestamptz not null default now()
);
create index if not exists lcbft_confidential_access_case_idx
  on public.lcbft_confidential_declaration_access_log(case_id, accessed_at desc);
alter table public.lcbft_confidential_declaration_access_log enable row level security;
revoke all on public.lcbft_confidential_declaration_access_log from public, anon, authenticated;
grant select on public.lcbft_confidential_declaration_access_log to authenticated;

create policy lcbft_confidential_access_log_select
on public.lcbft_confidential_declaration_access_log
for select to authenticated using (
  portefeuille_id = public.pilotage_my_portefeuille()
  and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']
  and exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif')
);

create or replace function public.lcbft_log_confidential_declaration_access(
  p_case_id uuid,
  p_action text default 'open_space'
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_portefeuille_id text;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise.' using errcode='42501';
  end if;
  if p_action not in ('open_space','read_history') then
    raise exception 'Action de consultation invalide.' using errcode='22023';
  end if;
  if not (coalesce(public.pilotage_my_roles(), array[]::text[]) && array['expert','associe','admin','super_admin'])
     or not exists (select 1 from public.team t where t.auth_user_id=auth.uid() and coalesce(t.statut,'actif')='actif') then
    raise exception 'Accès confidentiel non autorisé.' using errcode='42501';
  end if;
  select c.portefeuille_id into v_portefeuille_id
  from public.lcbft_cases c
  where c.id=p_case_id and c.portefeuille_id=public.pilotage_my_portefeuille();
  if v_portefeuille_id is null then
    raise exception 'Dossier inaccessible.' using errcode='42501';
  end if;
  insert into public.lcbft_confidential_declaration_access_log
    (case_id, portefeuille_id, actor_user_id, action)
  values (p_case_id, v_portefeuille_id, auth.uid(), p_action)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.lcbft_log_confidential_declaration_access(uuid,text) from public, anon;
grant execute on function public.lcbft_log_confidential_declaration_access(uuid,text) to authenticated;
