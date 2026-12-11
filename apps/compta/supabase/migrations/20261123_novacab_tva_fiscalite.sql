-- Novacab Compta — TVA & Fiscalité
-- Suivi opérationnel des obligations fiscales par dossier client.

create table if not exists public.tax_declarations (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text,
  client_id text not null references public.clients(id) on delete cascade,
  type text not null default 'ca3'
    check (type in ('ca3','ca12','is_acompte','is_solde','cfe','cvae','taxe_salaires','autre')),
  period_label text not null,
  date_debut date,
  date_fin date,
  date_echeance date,
  responsable_id text references public.team(id) on delete set null,
  statut text not null default 'a_preparer'
    check (statut in ('a_preparer','en_preparation','a_controler','validee','transmise','paiement_suivi','cloturee')),
  montant_du numeric(14,2),
  montant_paye numeric(14,2) not null default 0,
  date_paiement date,
  date_transmission date,
  reference_accuse text,
  commentaire text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tax_declarations_dates_check check (date_fin is null or date_debut is null or date_fin >= date_debut),
  constraint tax_declarations_amounts_check check (montant_du is null or montant_du >= 0),
  constraint tax_declarations_paid_check check (montant_paye >= 0)
);

create index if not exists tax_declarations_client_idx on public.tax_declarations(client_id);
create index if not exists tax_declarations_portfolio_idx on public.tax_declarations(portefeuille_id);
create index if not exists tax_declarations_deadline_idx on public.tax_declarations(date_echeance);
create index if not exists tax_declarations_status_idx on public.tax_declarations(statut);

create table if not exists public.tax_declaration_events (
  id uuid primary key default gen_random_uuid(),
  declaration_id uuid not null references public.tax_declarations(id) on delete cascade,
  actor_id uuid,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tax_declaration_events_declaration_idx
  on public.tax_declaration_events(declaration_id, created_at desc);

create or replace function public.novacab_log_tax_declaration_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    values (new.id, auth.uid(), 'declaration_created', jsonb_build_object('type', new.type, 'period_label', new.period_label, 'statut', new.statut));
    return new;
  end if;

  if old.statut is distinct from new.statut then
    insert into public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    values (new.id, auth.uid(), 'status_changed', jsonb_build_object('from', old.statut, 'to', new.statut));
  elsif old.montant_du is distinct from new.montant_du
     or old.montant_paye is distinct from new.montant_paye
     or old.date_paiement is distinct from new.date_paiement then
    insert into public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    values (new.id, auth.uid(), 'payment_updated', jsonb_build_object('montant_du', new.montant_du, 'montant_paye', new.montant_paye, 'date_paiement', new.date_paiement));
  else
    insert into public.tax_declaration_events(declaration_id, actor_id, event_type, details)
    values (new.id, auth.uid(), 'declaration_updated', jsonb_build_object('type', new.type, 'period_label', new.period_label));
  end if;
  return new;
end;
$$;

drop trigger if exists tax_declarations_audit_trigger on public.tax_declarations;
create trigger tax_declarations_audit_trigger
after insert or update on public.tax_declarations
for each row execute function public.novacab_log_tax_declaration_event();

create or replace function public.novacab_set_tax_declaration_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tax_declarations_updated_at_trigger on public.tax_declarations;
create trigger tax_declarations_updated_at_trigger
before update on public.tax_declarations
for each row execute function public.novacab_set_tax_declaration_updated_at();

alter table public.tax_declarations enable row level security;
alter table public.tax_declaration_events enable row level security;

drop policy if exists tax_declarations_select on public.tax_declarations;
create policy tax_declarations_select on public.tax_declarations
for select to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

drop policy if exists tax_declarations_insert on public.tax_declarations;
create policy tax_declarations_insert on public.tax_declarations
for insert to authenticated
with check (
  created_by = auth.uid()
  and public.pilotage_can_access_client_id(portefeuille_id, client_id)
);

drop policy if exists tax_declarations_update on public.tax_declarations;
create policy tax_declarations_update on public.tax_declarations
for update to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id))
with check (public.pilotage_can_access_client_id(portefeuille_id, client_id));

drop policy if exists tax_declarations_delete on public.tax_declarations;
create policy tax_declarations_delete on public.tax_declarations
for delete to authenticated
using (public.pilotage_can_access_client_id(portefeuille_id, client_id));

drop policy if exists tax_declaration_events_select on public.tax_declaration_events;
create policy tax_declaration_events_select on public.tax_declaration_events
for select to authenticated
using (
  exists (
    select 1 from public.tax_declarations d
    where d.id = declaration_id
      and public.pilotage_can_access_client_id(d.portefeuille_id, d.client_id)
  )
);

grant select, insert, update, delete on public.tax_declarations to authenticated;
grant select on public.tax_declaration_events to authenticated;

notify pgrst, 'reload schema';
