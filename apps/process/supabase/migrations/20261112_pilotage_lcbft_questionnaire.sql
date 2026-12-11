-- Novacab Process — LCB-FT phase 2 : questionnaire de connaissance client
-- Pré-requis : 20261105_pilotage_ldm.sql (fonctions d'identité, ldm_settings) et 20261111_pilotage_lcbft_core.sql.
-- Cette migration ne modifie aucune table Novacab.
--
-- Principes :
--  * le modèle du cabinet est versionné et immuable (modifier = publier une nouvelle version) ;
--  * chaque questionnaire client est une photographie (snapshot) du modèle au moment de sa création ;
--  * un questionnaire validé est figé ; le réviser crée une nouvelle version, l'ancienne est conservée ;
--  * toute écriture passe par des fonctions (RPC) : les tables ne sont ouvertes qu'en lecture ;
--  * le journal est append-only.

create extension if not exists pgcrypto;

-- ───────── 1. Tables

create table if not exists public.lcbft_questionnaire_templates (
  id uuid primary key default gen_random_uuid(),
  portefeuille_id text not null default public.pilotage_my_portefeuille(),
  version int not null,
  title text not null default 'Questionnaire LCB-FT',
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),
  change_note text,
  created_by_user_id uuid default auth.uid(),
  created_by_name text,
  created_at timestamptz not null default now(),
  unique (portefeuille_id, version)
);

create table if not exists public.lcbft_questionnaires (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.lcbft_cases(id) on delete restrict,
  portefeuille_id text not null,
  version_number int not null,
  status text not null default 'draft'
    check (status in ('draft','pending_validation','validated','superseded')),
  template_id uuid references public.lcbft_questionnaire_templates(id),
  template_version int not null,
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),          -- photographie du modèle
  custom_questions jsonb not null default '[]' check (jsonb_typeof(custom_questions) = 'array'), -- questions propres au dossier
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object'),
  general_comment text not null default '',
  row_version int not null default 1,                                          -- verrou optimiste
  revision_of uuid references public.lcbft_questionnaires(id),
  revision_reason text,
  created_by_user_id uuid not null default auth.uid(),
  created_by_name text,
  submitted_at timestamptz,
  submitted_by_user_id uuid,
  submitted_by_name text,
  validated_at timestamptz,
  validated_by_user_id uuid,
  validated_by_name text,
  validation_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (case_id, version_number)
);
-- Un seul questionnaire « ouvert » (brouillon ou en attente) par dossier.
create unique index if not exists lcbft_questionnaires_one_open
  on public.lcbft_questionnaires (case_id) where status in ('draft','pending_validation');
create index if not exists lcbft_questionnaires_case_idx
  on public.lcbft_questionnaires (case_id, version_number desc);

create table if not exists public.lcbft_questionnaire_events (
  id uuid primary key default gen_random_uuid(),
  questionnaire_id uuid not null references public.lcbft_questionnaires(id) on delete restrict,
  case_id uuid not null,
  portefeuille_id text not null,
  actor_user_id uuid,
  actor_name text,
  event_type text not null,
  comment text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists lcbft_questionnaire_events_case_idx
  on public.lcbft_questionnaire_events (case_id, created_at desc);

-- ───────── 2. Garde-fous : verrouillage, journal immuable, pas de suppression

create or replace function public.lcbft_q_lock_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un questionnaire LCB-FT ne se supprime pas.' using errcode = '42501';
  end if;
  if old.status <> 'draft' and coalesce(current_setting('pilotage.transition', true), '') <> 'on' then
    raise exception 'Questionnaire verrouillé (statut %). Créez une révision.', old.status using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trg_lcbft_q_lock on public.lcbft_questionnaires;
create trigger trg_lcbft_q_lock before update or delete on public.lcbft_questionnaires
  for each row execute function public.lcbft_q_lock_guard();

create or replace function public.lcbft_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'Journal en ajout seul : modification et suppression interdites.' using errcode = '42501';
end $$;
drop trigger if exists trg_lcbft_q_events_append_only on public.lcbft_questionnaire_events;
create trigger trg_lcbft_q_events_append_only before update or delete on public.lcbft_questionnaire_events
  for each row execute function public.lcbft_append_only();
drop trigger if exists trg_lcbft_templates_append_only on public.lcbft_questionnaire_templates;
create trigger trg_lcbft_templates_append_only before update or delete on public.lcbft_questionnaire_templates
  for each row execute function public.lcbft_append_only();

-- ───────── 3. Fonctions utilitaires

create or replace function public.lcbft_actor_name() returns text
language sql stable security definer set search_path = public as $$
  select nom::text from public.team where auth_user_id = auth.uid() limit 1
$$;

-- Valideurs : mêmes rôles et même règle des « quatre yeux » que les lettres de mission (ldm_settings).
create or replace function public.lcbft_is_approver() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_allowed text[];
begin
  select approver_roles into v_allowed from public.ldm_settings
   where portefeuille_id = public.pilotage_my_portefeuille();
  if v_allowed is null then v_allowed := array['expert','associe','admin','super_admin']; end if;
  return coalesce(public.pilotage_my_roles() && v_allowed, false);
end $$;

create or replace function public.lcbft_allow_self_validation() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select allow_self_approval from public.ldm_settings
                    where portefeuille_id = public.pilotage_my_portefeuille()), false)
$$;

-- Valide et normalise une liste de questions de modèle.
create or replace function public.lcbft_normalize_template_questions(p jsonb) returns jsonb
language plpgsql immutable as $$
declare e jsonb; v_out jsonb := '[]'; v_ids text[] := '{}'; v_id text; v_label text; v_help text; v_req jsonb; r text;
begin
  if p is null or jsonb_typeof(p) <> 'array' then raise exception 'Liste de questions invalide.'; end if;
  if jsonb_array_length(p) = 0 or jsonb_array_length(p) > 80 then raise exception 'Le modèle doit contenir entre 1 et 80 questions.'; end if;
  for e in select * from jsonb_array_elements(p) loop
    v_id := e->>'id';
    v_label := btrim(coalesce(e->>'label', ''));
    v_help := btrim(coalesce(e->>'help', ''));
    if v_id is null or v_id !~ '^[a-z0-9_]{2,24}$' then raise exception 'Identifiant de question invalide : %', coalesce(v_id, '(vide)'); end if;
    if v_id = any(v_ids) then raise exception 'Identifiant de question en double : %', v_id; end if;
    v_ids := v_ids || v_id;
    if length(v_label) < 5 or length(v_label) > 400 then raise exception 'Intitulé de question % : 5 à 400 caractères.', v_id; end if;
    if length(v_help) > 500 then raise exception 'Aide de la question % : 500 caractères maximum.', v_id; end if;
    if jsonb_typeof(coalesce(e->'active', 'true'::jsonb)) <> 'boolean' then raise exception 'Champ « active » invalide (%).', v_id; end if;
    v_req := coalesce(e->'commentRequiredOn', '[]'::jsonb);
    if jsonb_typeof(v_req) <> 'array' then raise exception 'Champ commentRequiredOn invalide (%).', v_id; end if;
    for r in select jsonb_array_elements_text(v_req) loop
      if r not in ('yes','no','na') then raise exception 'Valeur de commentaire obligatoire invalide : %', r; end if;
    end loop;
    v_out := v_out || jsonb_build_object(
      'id', v_id, 'label', v_label, 'help', v_help,
      'active', coalesce((e->>'active')::boolean, true),
      'commentRequiredOn', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements_text(v_req) x));
  end loop;
  if not exists (select 1 from jsonb_array_elements(v_out) x where (x->>'active')::boolean) then
    raise exception 'Au moins une question doit rester active.';
  end if;
  return v_out;
end $$;

-- Valide les questions propres à un dossier.
create or replace function public.lcbft_normalize_custom_questions(p jsonb) returns jsonb
language plpgsql immutable as $$
declare e jsonb; v_out jsonb := '[]'; v_ids text[] := '{}'; v_id text; v_label text; v_help text;
begin
  if p is null then return '[]'::jsonb; end if;
  if jsonb_typeof(p) <> 'array' then raise exception 'Questions du dossier invalides.'; end if;
  if jsonb_array_length(p) > 30 then raise exception '30 questions propres au dossier au maximum.'; end if;
  for e in select * from jsonb_array_elements(p) loop
    v_id := e->>'id'; v_label := btrim(coalesce(e->>'label', '')); v_help := btrim(coalesce(e->>'help', ''));
    if v_id is null or v_id !~ '^x_[a-z0-9]{4,20}$' then raise exception 'Identifiant de question du dossier invalide : %', coalesce(v_id, '(vide)'); end if;
    if v_id = any(v_ids) then raise exception 'Identifiant en double : %', v_id; end if;
    v_ids := v_ids || v_id;
    if length(v_label) < 5 or length(v_label) > 400 then raise exception 'Question du dossier : 5 à 400 caractères.'; end if;
    if length(v_help) > 500 then raise exception 'Aide de la question du dossier : 500 caractères maximum.'; end if;
    v_out := v_out || jsonb_build_object('id', v_id, 'label', v_label, 'help', v_help, 'custom', true);
  end loop;
  return v_out;
end $$;

-- Liste des points bloquant la soumission (vide = complet).
create or replace function public.lcbft_q_problems(q public.lcbft_questionnaires) returns text[]
language plpgsql stable as $$
declare e jsonb; i int := 0; a jsonb; v_ans text; v_conf boolean; v_com text; v_out text[] := '{}';
begin
  for e in select * from jsonb_array_elements(q.questions || q.custom_questions) loop
    i := i + 1;
    a := q.answers -> (e->>'id');
    v_ans := a->>'answer';
    v_conf := coalesce((a->>'confirmed') = 'true', false);
    v_com := btrim(coalesce(a->>'comment', ''));
    if v_ans is null then
      v_out := v_out || format('Question %s : réponse manquante', i);
    elsif not v_conf then
      v_out := v_out || format('Question %s : réponse à confirmer', i);
    elsif coalesce(e->'commentRequiredOn', '[]'::jsonb) ? v_ans and v_com = '' then
      v_out := v_out || format('Question %s : commentaire obligatoire', i);
    end if;
  end loop;
  return v_out;
end $$;

-- ───────── 4. Modèle du cabinet

-- Dernière version du modèle ; crée la version 1 (questionnaire de base) si le cabinet n'en a pas encore.
create or replace function public.lcbft_ensure_template() returns public.lcbft_questionnaire_templates
language plpgsql security definer set search_path = public as $$
declare v_pf text := public.pilotage_my_portefeuille(); t public.lcbft_questionnaire_templates;
begin
  if v_pf is null then raise exception 'Portefeuille introuvable' using errcode = '42501'; end if;
  select * into t from public.lcbft_questionnaire_templates where portefeuille_id = v_pf order by version desc limit 1;
  if found then return t; end if;
  perform pg_advisory_xact_lock(hashtext('lcbft_tpl:' || v_pf));
  select * into t from public.lcbft_questionnaire_templates where portefeuille_id = v_pf order by version desc limit 1;
  if found then return t; end if;
  insert into public.lcbft_questionnaire_templates (portefeuille_id, version, title, questions, change_note, created_by_user_id, created_by_name)
  values (v_pf, 1, 'Questionnaire LCB-FT', $q$[
    {"id":"q01","label":"L'entité a-t-elle subi un contrôle fiscal avec des redressements importants ?","help":"","active":true,"commentRequiredOn":[]},
    {"id":"q02","label":"Existe-t-il des filiales ou des comptes bancaires significatifs dans des pays étrangers qui n'ont en apparence aucun lien commercial évident avec l'entité ?","help":"","active":true,"commentRequiredOn":[]},
    {"id":"q03","label":"Existe-t-il des transactions (opération commerciale ou boursière, négociation) avec des pays faisant partie de la liste des pays nécessitant une vigilance renforcée ?","help":"","active":true,"commentRequiredOn":[]},
    {"id":"q04","label":"L'entité exerce-t-elle une activité générant d'importants mouvements d'argent liquide ?","help":"","active":true,"commentRequiredOn":[]},
    {"id":"q05","label":"Existe-t-il parmi les fournisseurs de la structure des entités localisées dans un pays à risque ?","help":"","active":true,"commentRequiredOn":[]},
    {"id":"q06","label":"Existe-t-il parmi les clients de la structure des entités localisées dans un pays à risque ?","help":"","active":true,"commentRequiredOn":[]}
  ]$q$::jsonb, 'Questionnaire de base', auth.uid(), public.lcbft_actor_name())
  returning * into t;
  return t;
end $$;

-- Publie une nouvelle version du modèle (réservé aux valideurs). Une question n'est jamais supprimée : elle est désactivée.
create or replace function public.lcbft_template_publish(p_questions jsonb, p_note text default null)
returns public.lcbft_questionnaire_templates
language plpgsql security definer set search_path = public as $$
declare v_pf text := public.pilotage_my_portefeuille(); cur public.lcbft_questionnaire_templates; t public.lcbft_questionnaire_templates;
        v_norm jsonb; v_missing text;
begin
  if v_pf is null then raise exception 'Portefeuille introuvable' using errcode = '42501'; end if;
  if not public.lcbft_is_approver() then raise exception 'Modification du modèle réservée aux associés / experts' using errcode = '42501'; end if;
  if coalesce(length(btrim(p_note)), 0) < 5 then raise exception 'Une note de modification est obligatoire (5 caractères minimum).'; end if;
  cur := public.lcbft_ensure_template();
  perform pg_advisory_xact_lock(hashtext('lcbft_tpl:' || v_pf));
  select * into cur from public.lcbft_questionnaire_templates where portefeuille_id = v_pf order by version desc limit 1;
  v_norm := public.lcbft_normalize_template_questions(p_questions);
  select string_agg(x->>'id', ', ') into v_missing
    from jsonb_array_elements(cur.questions) x
   where not exists (select 1 from jsonb_array_elements(v_norm) n where n->>'id' = x->>'id');
  if v_missing is not null then
    raise exception 'Une question existante ne peut pas être supprimée, seulement désactivée (%).', v_missing;
  end if;
  if v_norm = cur.questions then raise exception 'Aucune modification par rapport à la version %.', cur.version; end if;
  insert into public.lcbft_questionnaire_templates (portefeuille_id, version, title, questions, change_note, created_by_user_id, created_by_name)
  values (v_pf, cur.version + 1, cur.title, v_norm, btrim(p_note), auth.uid(), public.lcbft_actor_name())
  returning * into t;
  return t;
end $$;

-- ───────── 5. Questionnaire d'un dossier

create or replace function public.lcbft_q_event(q public.lcbft_questionnaires, p_type text, p_comment text default null, p_details jsonb default null)
returns void language sql security definer set search_path = public as $$
  insert into public.lcbft_questionnaire_events (questionnaire_id, case_id, portefeuille_id, actor_user_id, actor_name, event_type, comment, details)
  values (q.id, q.case_id, q.portefeuille_id, auth.uid(), public.lcbft_actor_name(), p_type, p_comment, p_details)
$$;

-- Crée le premier questionnaire d'un dossier, ou une révision du dernier questionnaire validé.
create or replace function public.lcbft_q_create(p_case uuid, p_reason text default null)
returns public.lcbft_questionnaires
language plpgsql security definer set search_path = public as $$
declare c public.lcbft_cases; t public.lcbft_questionnaire_templates; prev public.lcbft_questionnaires; q public.lcbft_questionnaires;
        v_questions jsonb; v_answers jsonb := '{}'; v_custom jsonb := '[]'; v_n int; k text; v jsonb; v_ids text[];
begin
  select * into c from public.lcbft_cases where id = p_case for update;
  if not found or c.portefeuille_id is distinct from public.pilotage_my_portefeuille() then
    raise exception 'Dossier introuvable' using errcode = '42501';
  end if;
  if c.status = 'closed' then raise exception 'Dossier clôturé : questionnaire impossible.'; end if;
  if exists (select 1 from public.lcbft_questionnaires where case_id = p_case and status in ('draft','pending_validation')) then
    raise exception 'Un questionnaire est déjà en cours pour ce dossier.';
  end if;

  t := public.lcbft_ensure_template();
  select coalesce(jsonb_agg(x order by ord), '[]'::jsonb) into v_questions
    from jsonb_array_elements(t.questions) with ordinality as a(x, ord) where (x->>'active')::boolean;

  select * into prev from public.lcbft_questionnaires where case_id = p_case order by version_number desc limit 1;
  if found then
    if coalesce(length(btrim(p_reason)), 0) < 5 then raise exception 'Le motif de la révision est obligatoire (5 caractères minimum).'; end if;
    v_custom := prev.custom_questions;
    v_ids := array(select x->>'id' from jsonb_array_elements(v_questions || v_custom) x);
    -- Les réponses sont reprises mais doivent être reconfirmées une à une.
    for k, v in select * from jsonb_each(prev.answers) loop
      if k = any(v_ids) then v_answers := v_answers || jsonb_build_object(k, v || '{"confirmed":false}'::jsonb); end if;
    end loop;
    v_n := prev.version_number + 1;
  else
    v_n := 1;
  end if;

  insert into public.lcbft_questionnaires (case_id, portefeuille_id, version_number, template_id, template_version, questions,
      custom_questions, answers, general_comment, revision_of, revision_reason, created_by_user_id, created_by_name)
  values (p_case, c.portefeuille_id, v_n, t.id, t.version, v_questions, v_custom, v_answers,
      case when prev.id is not null then prev.general_comment else '' end,
      prev.id, case when prev.id is not null then btrim(p_reason) end, auth.uid(), public.lcbft_actor_name())
  returning * into q;

  perform public.lcbft_q_event(q, case when v_n = 1 then 'CREATED' else 'REVISION_STARTED' end, btrim(p_reason),
    jsonb_build_object('versionNumber', v_n, 'templateVersion', t.version, 'questionCount', jsonb_array_length(v_questions)));
  return q;
end $$;

-- Enregistre le contenu d'un brouillon, à tout moment, même incomplet. Verrou optimiste sur row_version.
create or replace function public.lcbft_q_save(p_id uuid, p_answers jsonb, p_custom jsonb, p_general text, p_expected int)
returns public.lcbft_questionnaires
language plpgsql security definer set search_path = public as $$
declare q public.lcbft_questionnaires; v_custom jsonb; v_ids text[]; v_clean jsonb := '{}'; k text; v jsonb;
        v_ans text; v_com text; v_conf boolean; v_changes jsonb := '[]'; v_old jsonb; v_new jsonb; v_label text;
        v_added jsonb; v_removed jsonb; v_general text; v_gen_changed boolean;
begin
  select * into q from public.lcbft_questionnaires where id = p_id for update;
  if not found or q.portefeuille_id is distinct from public.pilotage_my_portefeuille() then
    raise exception 'Questionnaire introuvable' using errcode = '42501';
  end if;
  if q.status <> 'draft' then raise exception 'Questionnaire verrouillé (statut %).', q.status using errcode = '42501'; end if;
  if p_expected is distinct from q.row_version then
    raise exception 'Ce questionnaire a été modifié entre-temps. Rechargez-le avant d''enregistrer.' using errcode = '40001';
  end if;

  v_custom := public.lcbft_normalize_custom_questions(p_custom);
  v_general := coalesce(p_general, '');
  if length(v_general) > 4000 then raise exception 'Commentaire général : 4000 caractères maximum.'; end if;
  v_ids := array(select x->>'id' from jsonb_array_elements(q.questions || v_custom) x);

  if p_answers is not null and jsonb_typeof(p_answers) <> 'object' then raise exception 'Réponses invalides.'; end if;
  for k, v in select * from jsonb_each(coalesce(p_answers, '{}'::jsonb)) loop
    continue when not (k = any(v_ids));            -- réponse d'une question retirée : ignorée
    v_ans := v->>'answer';
    if v_ans is not null and v_ans not in ('yes','no','na') then raise exception 'Réponse invalide : %', v_ans; end if;
    v_com := btrim(coalesce(v->>'comment', ''));
    if length(v_com) > 2000 then raise exception 'Commentaire : 2000 caractères maximum.'; end if;
    v_conf := v_ans is not null and coalesce((v->>'confirmed') = 'true', false);
    if v_ans is not null or v_com <> '' then
      v_clean := v_clean || jsonb_build_object(k, jsonb_build_object('answer', v_ans, 'comment', v_com, 'confirmed', v_conf));
    end if;
  end loop;

  -- Détail des changements pour le journal
  for k in select x from (select jsonb_object_keys(q.answers) x union select jsonb_object_keys(v_clean)) s order by 1 loop
    v_old := q.answers -> k; v_new := v_clean -> k;
    if v_old is distinct from v_new then
      select e->>'label' into v_label from jsonb_array_elements(q.questions || q.custom_questions || v_custom) e where e->>'id' = k limit 1;
      v_changes := v_changes || jsonb_build_object('id', k, 'label', v_label, 'from', v_old, 'to', v_new);
    end if;
  end loop;
  select coalesce(jsonb_agg(x->>'label'), '[]'::jsonb) into v_added
    from jsonb_array_elements(v_custom) x where not exists (select 1 from jsonb_array_elements(q.custom_questions) o where o->>'id' = x->>'id');
  select coalesce(jsonb_agg(x->>'label'), '[]'::jsonb) into v_removed
    from jsonb_array_elements(q.custom_questions) x where not exists (select 1 from jsonb_array_elements(v_custom) o where o->>'id' = x->>'id');

  v_gen_changed := v_general is distinct from q.general_comment;
  if v_changes = '[]'::jsonb and v_added = '[]'::jsonb and v_removed = '[]'::jsonb and not v_gen_changed then
    return q;                                      -- rien à enregistrer
  end if;

  update public.lcbft_questionnaires
     set answers = v_clean, custom_questions = v_custom, general_comment = v_general, row_version = row_version + 1
   where id = q.id returning * into q;

  perform public.lcbft_q_event(q, 'ANSWERS_SAVED', null,
    jsonb_build_object('changes', v_changes, 'customAdded', v_added, 'customRemoved', v_removed, 'generalCommentChanged', v_gen_changed));
  return q;
end $$;

-- Transitions : submit, validate, reject, withdraw
create or replace function public.lcbft_q_transition(p_id uuid, p_action text, p_comment text default null)
returns public.lcbft_questionnaires
language plpgsql security definer set search_path = public as $$
declare q public.lcbft_questionnaires; v_problems text[]; v_name text := public.lcbft_actor_name(); v_prev uuid;
begin
  select * into q from public.lcbft_questionnaires where id = p_id for update;
  if not found or q.portefeuille_id is distinct from public.pilotage_my_portefeuille() then
    raise exception 'Questionnaire introuvable' using errcode = '42501';
  end if;
  perform set_config('pilotage.transition', 'on', true);

  if p_action = 'submit' then
    if q.status <> 'draft' then raise exception 'Statut % : soumission impossible.', q.status; end if;
    v_problems := public.lcbft_q_problems(q);
    if array_length(v_problems, 1) > 0 then
      raise exception 'Questionnaire incomplet (% point(s)) : %', array_length(v_problems, 1), array_to_string(v_problems[1:5], ' ; ');
    end if;
    update public.lcbft_questionnaires set status = 'pending_validation', submitted_at = now(), submitted_by_user_id = auth.uid(),
      submitted_by_name = v_name, row_version = row_version + 1 where id = q.id returning * into q;
    perform public.lcbft_q_event(q, 'SUBMITTED', p_comment);

  elsif p_action in ('validate', 'reject') then
    if q.status <> 'pending_validation' then raise exception 'Statut % : décision impossible.', q.status; end if;
    if not public.lcbft_is_approver() then raise exception 'Réservé aux associés / experts' using errcode = '42501'; end if;
    if auth.uid() in (q.submitted_by_user_id, q.created_by_user_id) and not public.lcbft_allow_self_validation() then
      raise exception 'Vous ne pouvez pas valider un questionnaire que vous avez saisi ou soumis (contrôle à quatre yeux).' using errcode = '42501';
    end if;
    if p_action = 'reject' then
      if coalesce(length(btrim(p_comment)), 0) < 5 then raise exception 'Un commentaire est obligatoire pour refuser.'; end if;
      update public.lcbft_questionnaires set status = 'draft', submitted_at = null, submitted_by_user_id = null,
        submitted_by_name = null, row_version = row_version + 1 where id = q.id returning * into q;
      perform public.lcbft_q_event(q, 'REJECTED', btrim(p_comment));
    else
      select id into v_prev from public.lcbft_questionnaires where case_id = q.case_id and status = 'validated' and id <> q.id;
      if v_prev is not null then
        update public.lcbft_questionnaires set status = 'superseded', row_version = row_version + 1 where id = v_prev;
        perform public.lcbft_q_event((select x from public.lcbft_questionnaires x where x.id = v_prev), 'SUPERSEDED', null,
          jsonb_build_object('supersededBy', q.version_number));
      end if;
      update public.lcbft_questionnaires set status = 'validated', validated_at = now(), validated_by_user_id = auth.uid(),
        validated_by_name = v_name, validation_comment = nullif(btrim(coalesce(p_comment, '')), ''), row_version = row_version + 1
        where id = q.id returning * into q;
      perform public.lcbft_q_event(q, 'VALIDATED', nullif(btrim(coalesce(p_comment, '')), ''));
    end if;

  elsif p_action = 'withdraw' then
    if q.status <> 'pending_validation' then raise exception 'Seule une soumission en attente peut être retirée.'; end if;
    if auth.uid() is distinct from q.submitted_by_user_id and not public.lcbft_is_approver() then
      raise exception 'Seul l''auteur de la soumission ou un valideur peut la retirer.' using errcode = '42501';
    end if;
    update public.lcbft_questionnaires set status = 'draft', submitted_at = null, submitted_by_user_id = null,
      submitted_by_name = null, row_version = row_version + 1 where id = q.id returning * into q;
    perform public.lcbft_q_event(q, 'WITHDRAWN', p_comment);

  else
    raise exception 'Action inconnue : %', p_action;
  end if;
  return q;
end $$;

-- ───────── 6. RLS et droits : lecture seule sur les tables, écriture par fonctions

alter table public.lcbft_questionnaire_templates enable row level security;
alter table public.lcbft_questionnaires enable row level security;
alter table public.lcbft_questionnaire_events enable row level security;

drop policy if exists lcbft_tpl_read on public.lcbft_questionnaire_templates;
create policy lcbft_tpl_read on public.lcbft_questionnaire_templates
  for select to authenticated using (portefeuille_id = public.pilotage_my_portefeuille());
drop policy if exists lcbft_q_read on public.lcbft_questionnaires;
create policy lcbft_q_read on public.lcbft_questionnaires
  for select to authenticated using (portefeuille_id = public.pilotage_my_portefeuille());
drop policy if exists lcbft_qevents_read on public.lcbft_questionnaire_events;
create policy lcbft_qevents_read on public.lcbft_questionnaire_events
  for select to authenticated using (portefeuille_id = public.pilotage_my_portefeuille());

revoke all on public.lcbft_questionnaire_templates, public.lcbft_questionnaires, public.lcbft_questionnaire_events from anon, authenticated;
grant select on public.lcbft_questionnaire_templates, public.lcbft_questionnaires, public.lcbft_questionnaire_events to authenticated;

revoke execute on function public.lcbft_ensure_template() from public, anon;
revoke execute on function public.lcbft_template_publish(jsonb, text) from public, anon;
revoke execute on function public.lcbft_q_create(uuid, text) from public, anon;
revoke execute on function public.lcbft_q_save(uuid, jsonb, jsonb, text, int) from public, anon;
revoke execute on function public.lcbft_q_transition(uuid, text, text) from public, anon;
revoke execute on function public.lcbft_q_event(public.lcbft_questionnaires, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.lcbft_ensure_template() to authenticated;
grant execute on function public.lcbft_template_publish(jsonb, text) to authenticated;
grant execute on function public.lcbft_q_create(uuid, text) to authenticated;
grant execute on function public.lcbft_q_save(uuid, jsonb, jsonb, text, int) to authenticated;
grant execute on function public.lcbft_q_transition(uuid, text, text) to authenticated;
