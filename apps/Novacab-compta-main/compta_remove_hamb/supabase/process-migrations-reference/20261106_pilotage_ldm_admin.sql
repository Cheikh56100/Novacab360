-- Pilotage v0.4 — édition du barème et des modèles. À appliquer après 20261105_pilotage_ldm.sql.

-- Le portefeuille est renseigné automatiquement à la création (l'utilisateur ne choisit jamais le cabinet).
alter table public.pricing_items alter column portefeuille_id set default public.pilotage_my_portefeuille();
alter table public.ldm_templates alter column portefeuille_id set default public.pilotage_my_portefeuille();
alter table public.ldm_settings  alter column portefeuille_id set default public.pilotage_my_portefeuille();

-- Un modèle est immuable : seul son titre et son état actif peuvent changer.
-- Modifier le texte = créer une nouvelle version (les lettres déjà émises gardent leur texte figé).
create or replace function public.ldm_template_immutable() returns trigger language plpgsql as $$
begin
  if new.content_template is distinct from old.content_template
     or new.version is distinct from old.version
     or new.template_key is distinct from old.template_key
     or new.target_legal_form is distinct from old.target_legal_form then
    raise exception 'Un modèle est immuable : créez une nouvelle version.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_ldm_template_immutable on public.ldm_templates;
create trigger trg_ldm_template_immutable before update on public.ldm_templates
  for each row execute function public.ldm_template_immutable();

-- Cohérence du barème côté base (la validation fine est faite dans l'application).
alter table public.pricing_items drop constraint if exists pricing_code_format;
alter table public.pricing_items add constraint pricing_code_format check (code ~ '^[A-Z0-9_]{2,40}$');
alter table public.pricing_items drop constraint if exists pricing_price_positive;
alter table public.pricing_items add constraint pricing_price_positive check (default_unit_price >= 0);

-- Journal des modifications du barème (qui a changé quel prix, quand) : append-only.
create table if not exists public.pricing_audit_logs (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  user_id uuid not null default auth.uid(),
  entity text not null check (entity in ('pricing_item','template','settings')),
  entity_key text not null,
  action_type text not null,
  before_data jsonb, after_data jsonb,
  created_at timestamptz not null default now()
);
alter table public.pricing_audit_logs enable row level security;
create policy pricing_audit_read on public.pricing_audit_logs for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());
create policy pricing_audit_insert on public.pricing_audit_logs for insert to authenticated
  with check (portefeuille_id = public.pilotage_my_portefeuille() and user_id = auth.uid()
    and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']);
