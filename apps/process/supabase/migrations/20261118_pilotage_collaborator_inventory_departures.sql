-- v0.6.95 : procédure de départ collaborateur et validation de restitution
begin;
create table if not exists public.pilotage_collaborator_departures (
 id uuid primary key default gen_random_uuid(),
 portefeuille_id text not null,
 collaborator_id text not null,
 collaborator_name text not null,
 departure_date date not null,
 status text not null default 'in_progress' check (status in ('in_progress','closed')),
 notes text,
 final_decision text,
 inventory_snapshot jsonb not null default '[]'::jsonb,
 inventory_empty_confirmed boolean not null default false,
 validated_by uuid references auth.users(id),
 validated_at timestamptz,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists pilotage_collaborator_departures_portfolio_idx on public.pilotage_collaborator_departures(portefeuille_id,departure_date desc);
create index if not exists pilotage_collaborator_departures_person_idx on public.pilotage_collaborator_departures(portefeuille_id,collaborator_id,created_at desc);
alter table public.pilotage_collaborator_departures enable row level security;
drop policy if exists pilotage_collaborator_departures_select on public.pilotage_collaborator_departures;
create policy pilotage_collaborator_departures_select on public.pilotage_collaborator_departures for select to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id));
drop policy if exists pilotage_collaborator_departures_insert on public.pilotage_collaborator_departures;
create policy pilotage_collaborator_departures_insert on public.pilotage_collaborator_departures for insert to authenticated with check (public.pilotage_inventory_is_manager(portefeuille_id) and created_by=auth.uid());
drop policy if exists pilotage_collaborator_departures_update on public.pilotage_collaborator_departures;
create policy pilotage_collaborator_departures_update on public.pilotage_collaborator_departures for update to authenticated using (public.pilotage_inventory_is_manager(portefeuille_id)) with check (public.pilotage_inventory_is_manager(portefeuille_id) and (validated_by is null or validated_by=auth.uid()));
create or replace function public.pilotage_validate_collaborator_departure()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare item jsonb;
begin
 if tg_op='UPDATE' and old.status='closed' then
  raise exception 'Un départ clôturé est définitif et ne peut plus être modifié.';
 end if;
 if new.status='closed' then
  if new.validated_by is null or new.validated_at is null or nullif(trim(coalesce(new.final_decision,'')),'') is null then
   raise exception 'La validation finale, son auteur et la décision du responsable sont obligatoires.';
  end if;
  if jsonb_typeof(new.inventory_snapshot)<>'array' then
   raise exception 'L’instantané de l’inventaire doit être une liste.';
  end if;
  if jsonb_array_length(new.inventory_snapshot)=0 and not new.inventory_empty_confirmed then
   raise exception 'Confirmez explicitement l’absence de matériel confié.';
  end if;
  for item in select value from jsonb_array_elements(new.inventory_snapshot) loop
   if coalesce(item->>'status','') not in ('returned','missing') then
    raise exception 'Tous les éléments doivent être restitués ou déclarés manquants avant clôture.';
   end if;
   if item->>'status'='missing' and nullif(trim(coalesce(item->>'return_notes','')),'') is null then
    raise exception 'Chaque élément manquant doit être accompagné d’une explication.';
   end if;
   if item->>'status'='returned' and (nullif(item->>'return_date','') is null or nullif(item->>'return_condition','') is null) then
    raise exception 'Chaque élément restitué doit avoir une date et un état de retour.';
   end if;
  end loop;
 end if;
 return new;
end;
$$;
drop trigger if exists pilotage_validate_collaborator_departure on public.pilotage_collaborator_departures;
create trigger pilotage_validate_collaborator_departure before insert or update on public.pilotage_collaborator_departures for each row execute function public.pilotage_validate_collaborator_departure();
commit;
