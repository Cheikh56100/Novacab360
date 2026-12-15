-- Novacab Process 0.6.192 — Checklist documentaire permanente et annuelle
-- À exécuter une seule fois dans Supabase SQL Editor.

create table if not exists public.documentary_checklist_items (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  client_id text not null,
  scope text not null check (scope in ('permanent','annual')),
  exercise integer not null default 0,
  item_key text not null,
  label text not null,
  status text not null default 'À compléter' check (status in ('À compléter','En cours','Conforme','Non applicable')),
  comment text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  document_path text,
  document_name text,
  checked_at timestamptz,
  checked_by uuid,
  updated_by uuid,
  last_updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documentary_checklist_scope_exercise_check check (
    (scope = 'permanent' and exercise = 0) or (scope = 'annual' and exercise between 2000 and 2100)
  ),
  constraint documentary_checklist_item_unique unique (client_id, scope, exercise, item_key)
);

create index if not exists documentary_checklist_portfolio_idx
  on public.documentary_checklist_items(portefeuille_id, scope, exercise);
create index if not exists documentary_checklist_client_idx
  on public.documentary_checklist_items(client_id, scope, exercise);

create table if not exists public.documentary_checklist_history (
  id bigint generated always as identity primary key,
  item_id uuid not null,
  portefeuille_id text not null,
  client_id text not null,
  changed_by uuid,
  changed_by_name text,
  changed_at timestamptz not null default now(),
  old_values jsonb,
  new_values jsonb not null
);
create index if not exists documentary_checklist_history_item_idx
  on public.documentary_checklist_history(item_id, changed_at desc);

create or replace function public.documentary_checklist_audit_fn()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.documentary_checklist_history(
    item_id, portefeuille_id, client_id, changed_by, changed_by_name, old_values, new_values
  ) values (
    new.id, new.portefeuille_id, new.client_id, auth.uid(), new.last_updated_by_name,
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$$;
drop trigger if exists documentary_checklist_audit on public.documentary_checklist_items;
create trigger documentary_checklist_audit
after insert or update on public.documentary_checklist_items
for each row execute function public.documentary_checklist_audit_fn();

alter table public.documentary_checklist_items enable row level security;
alter table public.documentary_checklist_history enable row level security;
drop policy if exists documentary_checklist_items_select on public.documentary_checklist_items;
drop policy if exists documentary_checklist_items_insert on public.documentary_checklist_items;
drop policy if exists documentary_checklist_items_update on public.documentary_checklist_items;
drop policy if exists documentary_checklist_items_delete on public.documentary_checklist_items;
create policy documentary_checklist_items_select on public.documentary_checklist_items
  for select to authenticated using (is_super_admin() or portefeuille_id = current_portefeuille_id());
create policy documentary_checklist_items_insert on public.documentary_checklist_items
  for insert to authenticated with check (is_super_admin() or portefeuille_id = current_portefeuille_id());
create policy documentary_checklist_items_update on public.documentary_checklist_items
  for update to authenticated using (is_super_admin() or portefeuille_id = current_portefeuille_id())
  with check (is_super_admin() or portefeuille_id = current_portefeuille_id());
create policy documentary_checklist_items_delete on public.documentary_checklist_items
  for delete to authenticated using (is_super_admin() or portefeuille_id = current_portefeuille_id());
drop policy if exists documentary_checklist_history_select on public.documentary_checklist_history;
create policy documentary_checklist_history_select on public.documentary_checklist_history
  for select to authenticated using (is_super_admin() or portefeuille_id = current_portefeuille_id());

insert into storage.buckets(id, name, public, file_size_limit)
values ('documentary-checklists','documentary-checklists',false,26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;
drop policy if exists documentary_checklists_storage_select on storage.objects;
drop policy if exists documentary_checklists_storage_insert on storage.objects;
drop policy if exists documentary_checklists_storage_update on storage.objects;
drop policy if exists documentary_checklists_storage_delete on storage.objects;
create policy documentary_checklists_storage_select on storage.objects
  for select to authenticated using (bucket_id = 'documentary-checklists' and (is_super_admin() or (storage.foldername(name))[1] = current_portefeuille_id()));
create policy documentary_checklists_storage_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'documentary-checklists' and (is_super_admin() or (storage.foldername(name))[1] = current_portefeuille_id()));
create policy documentary_checklists_storage_update on storage.objects
  for update to authenticated using (bucket_id = 'documentary-checklists' and (is_super_admin() or (storage.foldername(name))[1] = current_portefeuille_id()))
  with check (bucket_id = 'documentary-checklists' and (is_super_admin() or (storage.foldername(name))[1] = current_portefeuille_id()));
create policy documentary_checklists_storage_delete on storage.objects
  for delete to authenticated using (bucket_id = 'documentary-checklists' and (is_super_admin() or (storage.foldername(name))[1] = current_portefeuille_id()));

grant select, insert, update, delete on public.documentary_checklist_items to authenticated;
grant select on public.documentary_checklist_history to authenticated;
