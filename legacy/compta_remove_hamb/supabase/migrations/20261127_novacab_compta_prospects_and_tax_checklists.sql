-- Novacab Compta : permissions prospects + checklists fiscales par dossier/exercice.
-- Migration additive et limitée au portefeuille de l'utilisateur connecté.
begin;

grant select, insert, update, delete on public.ldm_prospects to authenticated;

-- Les politiques permissives sont combinées par OR : ces règles restaurent les droits
-- du portefeuille courant sans exposer les prospects d'un autre cabinet.
drop policy if exists ldm_prospects_compta_select on public.ldm_prospects;
create policy ldm_prospects_compta_select on public.ldm_prospects
  for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());
drop policy if exists ldm_prospects_compta_insert on public.ldm_prospects;
create policy ldm_prospects_compta_insert on public.ldm_prospects
  for insert to authenticated
  with check (
    portefeuille_id = public.pilotage_my_portefeuille()
    and created_by_user_id = auth.uid()
  );
drop policy if exists ldm_prospects_compta_update on public.ldm_prospects;
create policy ldm_prospects_compta_update on public.ldm_prospects
  for update to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille())
  with check (portefeuille_id = public.pilotage_my_portefeuille());
drop policy if exists ldm_prospects_compta_delete on public.ldm_prospects;
create policy ldm_prospects_compta_delete on public.ldm_prospects
  for delete to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());

create table if not exists public.tax_checklist_items (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  exercise integer not null,
  category text not null check (category in ('is','ir','cfe','cvae','autres')),
  item_key text not null,
  label text not null,
  applicable boolean not null default true,
  status text not null default 'a_faire' check (status in ('a_faire','en_cours','termine')),
  due_date date,
  responsable_id uuid,
  commentaire text,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (portefeuille_id, client_id, exercise, category, item_key)
);
create index if not exists tax_checklist_items_client_year_idx
  on public.tax_checklist_items(portefeuille_id, client_id, exercise, category);
alter table public.tax_checklist_items enable row level security;
drop policy if exists tax_checklist_items_select on public.tax_checklist_items;
create policy tax_checklist_items_select on public.tax_checklist_items
  for select to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists tax_checklist_items_insert on public.tax_checklist_items;
create policy tax_checklist_items_insert on public.tax_checklist_items
  for insert to authenticated
  with check (updated_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists tax_checklist_items_update on public.tax_checklist_items;
create policy tax_checklist_items_update on public.tax_checklist_items
  for update to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
  with check (updated_by = auth.uid() and public.pilotage_can_access_client_id(portefeuille_id, client_id));
drop policy if exists tax_checklist_items_delete on public.tax_checklist_items;
create policy tax_checklist_items_delete on public.tax_checklist_items
  for delete to authenticated
  using (public.pilotage_can_access_client_id(portefeuille_id, client_id));
grant select, insert, update, delete on public.tax_checklist_items to authenticated;
notify pgrst, 'reload schema';
commit;
