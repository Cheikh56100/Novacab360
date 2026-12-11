-- Novacab Process : données salariales nécessaires au calcul de rentabilité des collaborateurs.
-- Les montants sont strictement isolés par portefeuille et exercice.
create table if not exists public.process_collaborator_costs (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  team_member_id text not null,
  budget_year integer not null,
  annual_gross_salary numeric(14,2) not null check (annual_gross_salary >= 0),
  annual_employer_cost numeric(14,2) not null check (annual_employer_cost >= 0),
  target_gross_multiple numeric(6,2) not null default 3.00 check (target_gross_multiple > 0),
  target_employer_multiple numeric(6,2) not null default 3.00 check (target_employer_multiple > 0),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint process_collaborator_costs_unique unique (portefeuille_id, team_member_id, budget_year)
);
create index if not exists process_collaborator_costs_year_idx on public.process_collaborator_costs(portefeuille_id,budget_year);

create or replace function public.process_can_manage_collaborator_costs(p_portefeuille_id text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.team t
    where t.auth_user_id = auth.uid()
      and t.portefeuille_id::text = p_portefeuille_id
      and lower(coalesce(nullif(trim(t.statut),''),'actif')) = 'actif'
      and (
        lower(coalesce(t.role::text,'')) in ('admin','super_admin','expert','directeur_mission','directeur_de_mission')
        or exists (
          select 1 from jsonb_array_elements_text(
            case when jsonb_typeof(to_jsonb(t.roles))='array' then to_jsonb(t.roles) else '[]'::jsonb end
          ) r(role_name)
          where lower(replace(replace(r.role_name,' ','_'),'-','_')) in ('admin','super_admin','expert','directeur_mission','directeur_de_mission')
        )
      )
  );
$$;
revoke all on function public.process_can_manage_collaborator_costs(text) from public, anon;
grant execute on function public.process_can_manage_collaborator_costs(text) to authenticated;

alter table public.process_collaborator_costs enable row level security;
drop policy if exists process_collaborator_costs_select on public.process_collaborator_costs;
create policy process_collaborator_costs_select on public.process_collaborator_costs for select to authenticated
using (public.process_can_manage_collaborator_costs(portefeuille_id));
drop policy if exists process_collaborator_costs_insert on public.process_collaborator_costs;
create policy process_collaborator_costs_insert on public.process_collaborator_costs for insert to authenticated
with check (created_by = auth.uid() and public.process_can_manage_collaborator_costs(portefeuille_id));
drop policy if exists process_collaborator_costs_update on public.process_collaborator_costs;
create policy process_collaborator_costs_update on public.process_collaborator_costs for update to authenticated
using (public.process_can_manage_collaborator_costs(portefeuille_id))
with check (public.process_can_manage_collaborator_costs(portefeuille_id));
drop policy if exists process_collaborator_costs_delete on public.process_collaborator_costs;
create policy process_collaborator_costs_delete on public.process_collaborator_costs for delete to authenticated
using (public.process_can_manage_collaborator_costs(portefeuille_id));
revoke all on public.process_collaborator_costs from anon;
grant select, insert, update, delete on public.process_collaborator_costs to authenticated;
notify pgrst, 'reload schema';
