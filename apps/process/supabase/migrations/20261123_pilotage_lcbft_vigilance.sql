-- Décisions de vigilance LCB-FT versionnées et historisées.
create table if not exists public.lcbft_vigilance_assessments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  client_id text not null,
  version_number integer not null,
  vigilance_level text not null check (vigilance_level in ('simplified','standard','enhanced','undetermined')),
  assessment_data jsonb not null default '{}'::jsonb,
  created_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique(case_id, version_number)
);
create index if not exists lcbft_vigilance_assessments_case_idx on public.lcbft_vigilance_assessments(case_id, version_number desc);
alter table public.lcbft_vigilance_assessments enable row level security;
drop policy if exists lcbft_vigilance_assessments_read on public.lcbft_vigilance_assessments;
create policy lcbft_vigilance_assessments_read on public.lcbft_vigilance_assessments for select to authenticated
using(portefeuille_id=public.pilotage_my_portefeuille() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_vigilance_assessments.case_id and c.portefeuille_id=lcbft_vigilance_assessments.portefeuille_id));
drop policy if exists lcbft_vigilance_assessments_insert on public.lcbft_vigilance_assessments;
create policy lcbft_vigilance_assessments_insert on public.lcbft_vigilance_assessments for insert to authenticated
with check(portefeuille_id=public.pilotage_my_portefeuille() and created_by_user_id=auth.uid() and exists(select 1 from public.lcbft_cases c where c.id=lcbft_vigilance_assessments.case_id and c.portefeuille_id=lcbft_vigilance_assessments.portefeuille_id and c.client_id=lcbft_vigilance_assessments.client_id));
revoke update, delete on public.lcbft_vigilance_assessments from authenticated;
grant select, insert on public.lcbft_vigilance_assessments to authenticated;

-- Écriture atomique via RPC : les droits directs sur l'UPDATE de lcbft_cases
-- sont volontairement limités aux observations dans le cycle de vie.
create or replace function public.lcbft_vigilance_save(
  p_case_id uuid,
  p_client_id text,
  p_version_number integer,
  p_vigilance_level text,
  p_assessment_data jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_portefeuille text := public.pilotage_my_portefeuille();
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  if p_vigilance_level not in ('simplified','standard','enhanced') then
    raise exception 'Niveau de vigilance invalide';
  end if;
  if not exists (
    select 1 from public.lcbft_cases c
     where c.id = p_case_id and c.client_id = p_client_id
       and c.portefeuille_id = v_portefeuille
  ) then raise exception 'Dossier introuvable ou hors périmètre'; end if;
  insert into public.lcbft_vigilance_assessments(
    case_id, portefeuille_id, client_id, version_number, vigilance_level,
    assessment_data, created_by_user_id
  ) values (
    p_case_id, v_portefeuille, p_client_id, p_version_number, p_vigilance_level,
    coalesce(p_assessment_data, '{}'::jsonb), auth.uid()
  ) returning id into v_id;
  update public.lcbft_cases
     set vigilance_level = p_vigilance_level,
         next_review_at = nullif(p_assessment_data->>'next_review_at','')::timestamptz,
         updated_by_user_id = auth.uid()
   where id = p_case_id and portefeuille_id = v_portefeuille;
  return v_id;
end;
$$;
revoke all on function public.lcbft_vigilance_save(uuid,text,integer,text,jsonb) from public, anon;
grant execute on function public.lcbft_vigilance_save(uuid,text,integer,text,jsonb) to authenticated;
