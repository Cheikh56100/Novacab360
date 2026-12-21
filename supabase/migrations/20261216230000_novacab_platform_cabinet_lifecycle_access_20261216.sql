alter table public.portefeuilles add column if not exists is_active boolean not null default true;

drop policy if exists portefeuilles_select_super_admin on public.portefeuilles;
create policy portefeuilles_select_super_admin on public.portefeuilles for select to authenticated using (private.novacab_is_super_admin());

comment on column public.portefeuilles.is_active is 'Indique si le cabinet est actif sur la plateforme NOVACAB 360.';
