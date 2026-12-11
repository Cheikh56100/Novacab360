-- Novacab Process — tranche "Lettres de mission" (v0.3)
-- À exécuter dans le SQL Editor Supabase APRÈS avoir contrôlé les policies de public.team / public.clients
-- (voir docs/INTEGRATION-AUDIT.md §6). Les tables sont préfixées pour ne jamais toucher aux tables Novacab.
-- Hypothèses à vérifier : team.auth_user_id (uuid), team.portefeuille_id, team.role (text), team.roles (text[] ou jsonb).

create extension if not exists pgcrypto;

-- ───────── Fonctions d'identité (security definer : lisent uniquement la ligne de l'utilisateur courant)
create or replace function public.pilotage_my_portefeuille() returns text
language sql stable security definer set search_path = public as $$
  select portefeuille_id::text from public.team where auth_user_id = auth.uid() limit 1
$$;

create or replace function public.pilotage_my_roles() returns text[]
language sql stable security definer set search_path = public as $$
  select array_remove(array[role::text] || coalesce(
           (select array_agg(x) from jsonb_array_elements_text(to_jsonb(t.roles)) x), '{}'), null)
  from public.team t where t.auth_user_id = auth.uid() limit 1
$$;

-- ───────── 0. Réglages par cabinet (portefeuille)
create table public.ldm_settings (
  portefeuille_id text primary key,
  approver_roles text[] not null default array['expert','associe','admin','super_admin'],
  allow_self_approval boolean not null default false,       -- règle des « quatre yeux »
  max_coefficient_deviation numeric(5,4) not null default 0.15, -- au-delà : alerte pour l'approbateur
  vat_rate numeric(5,4) not null default 0.20,
  updated_at timestamptz not null default now()
);

-- ───────── 1. Catalogue tarifaire
create table public.pricing_items (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  code text not null,
  name text not null,
  category text not null,                                   -- Comptabilité, Social, Juridique, Fiscal, Conseil
  pricing_model text not null check (pricing_model in ('FIXED','UNIT','RANGE')),
  default_unit_price numeric(12,2) not null default 0,      -- FIXED : forfait ; UNIT : prix unitaire
  config jsonb not null default '{}',                       -- RANGE : {"tiers":[{"upTo":300,"price":1200},{"upTo":null,"price":5800}]}
  unit_label text,                                          -- « bulletin », « heure », « écritures / an »…
  periodicity text not null default 'annual' check (periodicity in ('annual','one_shot')),
  legal_forms text[],                                       -- NULL = toutes formes ; sinon liste (ex. {SCI})
  excluded_legal_forms text[],                              -- ex. BILAN exclu pour {SCI}
  sort_order int not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (portefeuille_id, code)
);

-- ───────── 2. Modèles de lettres (versionnés, jamais modifiés en place)
create table public.ldm_templates (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null,
  template_key text not null,
  title text not null,
  target_legal_form text,                                   -- NULL = universel
  content_template text not null,                           -- balises {{var}}, {{#if}}…{{else}}…{{/if}}, {{#each lines}}
  version int not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (portefeuille_id, template_key, version)
);

-- ───────── 3. Missions / lettres
create table public.missions (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  reference text,
  client_id text not null,                                  -- = public.clients.id (type Novacab, pas de FK inter-applications)
  client_snapshot jsonb not null default '{}',              -- données figées au moment de la génération
  cabinet_snapshot jsonb not null default '{}',
  template_id uuid references public.ldm_templates(id),
  template_key text,
  template_version int,
  version_number int not null default 1,
  parent_mission_id uuid references public.missions(id),
  status text not null default 'draft' check (status in
    ('draft','pending_approval','approved','rejected','sent','viewed','signed','expired','cancelled')),
  risk_level text check (risk_level in ('faible','standard','renforce')),  -- saisi tant que le module LCB-FT n'est pas relié
  subtotal_ht numeric(12,2) not null default 0,
  coefficient numeric(5,4) not null default 1,
  coefficient_note text,
  total_amount_ht numeric(12,2) not null default 0,
  body_rendered text,                                       -- texte final figé à la soumission
  internal_note text,
  created_by_user_id uuid not null default auth.uid(),
  approved_by_user_id uuid,
  submitted_at timestamptz, approved_at timestamptz,
  yousign_procedure_id text,                                -- tranche suivante
  signed_pdf_url text,                                      -- tranche suivante
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coefficient = 1 or coalesce(length(trim(coefficient_note)),0) >= 10)
);
create index on public.missions (portefeuille_id, status);
create index on public.missions (client_id);

-- ───────── 4. Lignes de prestations
create table public.mission_pricing_lines (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  pricing_item_id uuid references public.pricing_items(id),
  code text not null,
  label text not null,
  periodicity text not null default 'annual',
  quantity numeric(12,2) not null default 1 check (quantity > 0),
  grid_unit_price numeric(12,2) not null,                   -- prix de la grille au moment du calcul
  unit_price numeric(12,2) not null check (unit_price >= 0),-- prix appliqué (négocié éventuel)
  total_line_amount numeric(12,2) not null,
  sort_order int not null default 0
);
create index on public.mission_pricing_lines (mission_id);

-- ───────── 5. Journal d'audit (append-only)
create table public.mission_audit_logs (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  action_type text not null,
  comment text,
  created_at timestamptz not null default now()
);
create index on public.mission_audit_logs (mission_id, created_at);

-- ───────── Verrouillage : seule la fonction de transition peut modifier une mission non brouillon
create or replace function public.ldm_lock_guard() returns trigger language plpgsql as $$
begin
  if old.status <> 'draft' and coalesce(current_setting('pilotage.transition', true),'') <> 'on' then
    raise exception 'Lettre de mission verrouillée (statut %). Créez une nouvelle version.', old.status using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger trg_ldm_lock before update on public.missions for each row execute function public.ldm_lock_guard();

create or replace function public.ldm_log_created() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.mission_audit_logs(mission_id, user_id, action_type, comment)
  values (new.id, new.created_by_user_id, 'CREATED', 'Version ' || new.version_number);
  return new;
end $$;
create trigger trg_ldm_created after insert on public.missions for each row execute function public.ldm_log_created();

-- ───────── Transitions du workflow (seul point d'entrée pour changer le statut)
create or replace function public.ldm_transition(p_mission uuid, p_action text, p_comment text default null)
returns public.missions language plpgsql security definer set search_path = public as $$
declare
  m public.missions; s public.ldm_settings; v_roles text[]; v_is_approver boolean;
  v_sum numeric(12,2); v_new text; v_log text;
begin
  select * into m from public.missions where id = p_mission for update;
  if not found or m.portefeuille_id is distinct from public.pilotage_my_portefeuille() then
    raise exception 'Mission introuvable' using errcode = '42501';
  end if;
  select * into s from public.ldm_settings where portefeuille_id = m.portefeuille_id;
  if not found then s.approver_roles := array['expert','associe','admin','super_admin']; s.allow_self_approval := false; end if;
  v_roles := public.pilotage_my_roles();
  v_is_approver := v_roles && s.approver_roles;

  if p_action = 'submit' then
    if m.status not in ('draft') then raise exception 'Statut % : soumission impossible', m.status; end if;
    select coalesce(sum(total_line_amount),0) into v_sum from public.mission_pricing_lines where mission_id = m.id;
    if v_sum = 0 then raise exception 'Aucune prestation chiffrée'; end if;
    if round(v_sum * m.coefficient, 2) <> m.total_amount_ht then raise exception 'Total incohérent avec les lignes'; end if;
    if m.risk_level is null then raise exception 'Niveau de risque LCB-FT à renseigner'; end if;
    if coalesce(length(m.body_rendered),0) < 50 then raise exception 'Texte de la lettre manquant'; end if;
    v_new := 'pending_approval'; v_log := 'SUBMITTED_FOR_APPROVAL';
  elsif p_action in ('approve','reject') then
    if m.status <> 'pending_approval' then raise exception 'Statut % : décision impossible', m.status; end if;
    if not v_is_approver then raise exception 'Réservé aux associés / experts' using errcode = '42501'; end if;
    if m.created_by_user_id = auth.uid() and not s.allow_self_approval then
      raise exception 'Vous ne pouvez pas valider votre propre lettre (contrôle à quatre yeux)' using errcode = '42501';
    end if;
    if p_action = 'reject' and coalesce(length(trim(p_comment)),0) < 5 then raise exception 'Un commentaire est obligatoire pour refuser'; end if;
    v_new := case p_action when 'approve' then 'approved' else 'rejected' end;
    v_log := case p_action when 'approve' then 'APPROVED' else 'REJECTED' end;
  elsif p_action = 'reopen' then
    if m.status <> 'rejected' then raise exception 'Seule une lettre refusée peut être rouverte'; end if;
    v_new := 'draft'; v_log := 'REOPENED';
  else
    raise exception 'Action inconnue : %', p_action;
  end if;

  perform set_config('pilotage.transition', 'on', true);
  update public.missions set status = v_new,
    submitted_at = case when p_action = 'submit' then now() else submitted_at end,
    approved_by_user_id = case when p_action = 'approve' then auth.uid() else approved_by_user_id end,
    approved_at = case when p_action = 'approve' then now() else approved_at end
  where id = m.id returning * into m;
  insert into public.mission_audit_logs(mission_id, user_id, action_type, comment) values (m.id, auth.uid(), v_log, p_comment);
  return m;
end $$;

-- ───────── RLS : lecture/écriture limitées au portefeuille de l'utilisateur
alter table public.ldm_settings enable row level security;
alter table public.pricing_items enable row level security;
alter table public.ldm_templates enable row level security;
alter table public.missions enable row level security;
alter table public.mission_pricing_lines enable row level security;
alter table public.mission_audit_logs enable row level security;

create policy ldm_settings_read on public.ldm_settings for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());
create policy pricing_read on public.pricing_items for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());
create policy templates_read on public.ldm_templates for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());
-- Édition du catalogue / des modèles / des réglages : réservée aux approbateurs
create policy pricing_write on public.pricing_items for all to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille() and public.pilotage_my_roles() && array['expert','associe','admin','super_admin'])
  with check (portefeuille_id = public.pilotage_my_portefeuille() and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']);
create policy templates_write on public.ldm_templates for all to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille() and public.pilotage_my_roles() && array['expert','associe','admin','super_admin'])
  with check (portefeuille_id = public.pilotage_my_portefeuille() and public.pilotage_my_roles() && array['expert','associe','admin','super_admin']);
create policy ldm_settings_write on public.ldm_settings for all to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille() and public.pilotage_my_roles() && array['admin','super_admin'])
  with check (portefeuille_id = public.pilotage_my_portefeuille() and public.pilotage_my_roles() && array['admin','super_admin']);

create policy missions_read on public.missions for select to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille());
-- Création : le client doit être lisible par l'utilisateur (RLS de public.clients appliquée dans le sous-select)
create policy missions_insert on public.missions for insert to authenticated
  with check (portefeuille_id = public.pilotage_my_portefeuille() and status = 'draft'
    and created_by_user_id = auth.uid()
    and exists (select 1 from public.clients c where c.id::text = client_id));
create policy missions_update_draft on public.missions for update to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille() and status = 'draft')
  with check (portefeuille_id = public.pilotage_my_portefeuille() and status = 'draft');
create policy missions_delete_draft on public.missions for delete to authenticated
  using (portefeuille_id = public.pilotage_my_portefeuille() and status = 'draft' and created_by_user_id = auth.uid());

create policy lines_read on public.mission_pricing_lines for select to authenticated
  using (exists (select 1 from public.missions m where m.id = mission_id and m.portefeuille_id = public.pilotage_my_portefeuille()));
create policy lines_write on public.mission_pricing_lines for all to authenticated
  using (exists (select 1 from public.missions m where m.id = mission_id and m.status = 'draft' and m.portefeuille_id = public.pilotage_my_portefeuille()))
  with check (exists (select 1 from public.missions m where m.id = mission_id and m.status = 'draft' and m.portefeuille_id = public.pilotage_my_portefeuille()));

create policy audit_read on public.mission_audit_logs for select to authenticated
  using (exists (select 1 from public.missions m where m.id = mission_id and m.portefeuille_id = public.pilotage_my_portefeuille()));
-- Pas de policy INSERT/UPDATE/DELETE sur l'audit : écrit uniquement par triggers / ldm_transition (security definer).

grant execute on function public.ldm_transition(uuid, text, text) to authenticated;
