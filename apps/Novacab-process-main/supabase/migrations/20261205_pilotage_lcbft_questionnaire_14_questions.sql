-- Novacab Process — questionnaire LCB-FT standardisé en 14 questions
-- Pré-requis : migrations LCB-FT questionnaire (20261112) et hardening des axes (20261121).
-- Les modèles déjà publiés ne sont jamais modifiés : une nouvelle version est créée par portefeuille.
-- Les questionnaires déjà ouverts/validés conservent leur photographie historique.

-- Conserve les métadonnées de classement et de nature des questions dans le JSON du modèle.
create or replace function public.lcbft_normalize_template_questions(p jsonb) returns jsonb
language plpgsql immutable as $$
declare
  e jsonb; v_out jsonb := '[]'; v_ids text[] := '{}'; v_id text; v_label text; v_help text;
  v_req jsonb; r text; v_category text; v_type text;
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
    v_category := coalesce(e->>'category', case v_id
      when 'q01' then 'entity' when 'q02' then 'structure' when 'q03' then 'geography'
      when 'q04' then 'operations' when 'q05' then 'geography' when 'q06' then 'geography'
      when 'q07' then 'structure' when 'q08' then 'beneficial_owner' when 'q09' then 'beneficial_owner'
      when 'q10' then 'beneficial_owner' when 'q11' then 'directors' when 'q12' then 'operations'
      when 'q13' then 'operations' when 'q14' then 'operations' else 'entity' end);
    if v_category not in ('entity','beneficial_owner','shareholders','directors','structure','operations','geography') then
      raise exception 'Rubrique invalide pour la question % : %', v_id, v_category;
    end if;
    v_type := coalesce(e->>'question_type', e->>'questionType', case when v_id in ('q08','q09','q10','q11') then 'vigilance_control' else 'risk_factor' end);
    if v_type not in ('vigilance_control','risk_factor') then raise exception 'Nature invalide pour la question % : %', v_id, v_type; end if;
    v_out := v_out || jsonb_build_object(
      'id', v_id, 'label', v_label, 'help', v_help,
      'active', coalesce((e->>'active')::boolean, true),
      'commentRequiredOn', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements_text(v_req) x),
      'category', v_category, 'question_type', v_type
    );
  end loop;
  if not exists (select 1 from jsonb_array_elements(v_out) x where (x->>'active')::boolean) then
    raise exception 'Au moins une question doit rester active.';
  end if;
  return v_out;
end $$;

-- Modèle standard pour les nouveaux portefeuilles (14 questions).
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
  values (v_pf, 1, 'Questionnaire LCB-FT', public.lcbft_normalize_template_questions($q$[
    {"id":"q01","label":"L'entité a-t-elle subi un contrôle fiscal avec des redressements importants ?","help":"Préciser la période, la nature et les suites du contrôle.","active":true,"category":"entity","question_type":"risk_factor"},
    {"id":"q02","label":"Existe-t-il des filiales ou des comptes bancaires significatifs dans des pays étrangers sans lien commercial évident avec l'entité ?","help":"Identifier les pays, entités et raisons économiques.","active":true,"category":"structure","question_type":"risk_factor"},
    {"id":"q03","label":"L'entité réalise-t-elle des opérations avec des pays soumis à une vigilance renforcée ou faisant l'objet de sanctions ?","help":"Préciser les pays, la nature et la fréquence des opérations.","active":true,"category":"geography","question_type":"risk_factor"},
    {"id":"q04","label":"L'activité de l'entité génère-t-elle d'importants mouvements d'argent liquide ou des paiements en espèces ?","help":"Estimer les montants, la fréquence et les motifs économiques.","active":true,"category":"operations","question_type":"risk_factor"},
    {"id":"q05","label":"L'entité travaille-t-elle avec des fournisseurs établis dans des pays à risque ou soumis à sanctions ?","help":"Identifier les principaux fournisseurs et pays concernés.","active":true,"category":"geography","question_type":"risk_factor"},
    {"id":"q06","label":"L'entité travaille-t-elle avec des clients établis dans des pays à risque ou soumis à sanctions ?","help":"Identifier les principaux clients et pays concernés.","active":true,"category":"geography","question_type":"risk_factor"},
    {"id":"q07","label":"La structure de détention comporte-t-elle des sociétés interposées, trusts ou montages complexes difficiles à comprendre ?","help":"Décrire la chaîne de détention et la justification économique des structures interposées.","active":true,"category":"structure","question_type":"risk_factor"},
    {"id":"q08","label":"Les bénéficiaires effectifs de l'entité sont-ils tous identifiés et leur identité vérifiée à partir de documents fiables ?","help":"Indiquer les bénéficiaires effectifs, le mode de contrôle et les justificatifs consultés.","active":true,"category":"beneficial_owner","question_type":"vigilance_control","commentRequiredOn":["no"]},
    {"id":"q09","label":"La répartition du capital et des droits de vote est-elle cohérente avec les bénéficiaires effectifs déclarés ?","help":"Signaler les écarts entre les déclarations, les statuts, le registre et les informations recueillies.","active":true,"category":"beneficial_owner","question_type":"vigilance_control","commentRequiredOn":["no"]},
    {"id":"q10","label":"Un bénéficiaire effectif, dirigeant ou personne liée est-il une personne politiquement exposée (PPE) ?","help":"Préciser la fonction, le lien éventuel et les mesures de vigilance renforcée envisagées, sans collecter de données excessives.","active":true,"category":"beneficial_owner","question_type":"risk_factor","commentRequiredOn":["yes"]},
    {"id":"q11","label":"Les dirigeants ou bénéficiaires effectifs résident-ils dans un pays différent de celui du siège ou dans une zone présentant un risque accru ?","help":"Préciser les pays de résidence et les éléments objectifs justifiant l'analyse.","active":true,"category":"directors","question_type":"risk_factor"},
    {"id":"q12","label":"L'origine des fonds et, lorsque cela est pertinent, l'origine du patrimoine mobilisé sont-elles identifiées et cohérentes avec la situation du client ?","help":"Décrire les éléments obtenus et les éventuelles incohérences à approfondir.","active":true,"category":"operations","question_type":"vigilance_control","commentRequiredOn":["no"]},
    {"id":"q13","label":"Les opérations habituelles de l'entité sont-elles complexes, atypiques, sans justification économique apparente ou sans cohérence avec son activité ?","help":"Décrire les opérations, montants, contreparties et explications obtenues.","active":true,"category":"operations","question_type":"risk_factor","commentRequiredOn":["yes"]},
    {"id":"q14","label":"L'entité recourt-elle à des intermédiaires, paiements de tiers ou circuits financiers inhabituels qui rendent difficile l'identification du donneur d'ordre ou du bénéficiaire ?","help":"Identifier les intermédiaires, les circuits et la justification économique.","active":true,"category":"operations","question_type":"risk_factor","commentRequiredOn":["yes"]}
  ]$q$::jsonb), 'Questionnaire standard LCB-FT — 14 questions', auth.uid(), public.lcbft_actor_name())
  returning * into t;
  return t;
end $$;

-- Mise à niveau des modèles existants : ajout des questions manquantes dans une nouvelle version.
-- Les identifiants q01 à q06 et toutes les questions propres au cabinet sont conservés.
do $$
declare
  r record; v_questions jsonb; v_new jsonb; v_missing boolean; v_norm jsonb;
begin
  for r in
    select distinct on (portefeuille_id) portefeuille_id, version, title, questions
    from public.lcbft_questionnaire_templates
    order by portefeuille_id, version desc
  loop
    v_questions := r.questions;
    v_new := $q$[
      {"id":"q07","label":"La structure de détention comporte-t-elle des sociétés interposées, trusts ou montages complexes difficiles à comprendre ?","help":"Décrire la chaîne de détention et la justification économique des structures interposées.","active":true,"category":"structure","question_type":"risk_factor"},
      {"id":"q08","label":"Les bénéficiaires effectifs de l'entité sont-ils tous identifiés et leur identité vérifiée à partir de documents fiables ?","help":"Indiquer les bénéficiaires effectifs, le mode de contrôle et les justificatifs consultés.","active":true,"category":"beneficial_owner","question_type":"vigilance_control","commentRequiredOn":["no"]},
      {"id":"q09","label":"La répartition du capital et des droits de vote est-elle cohérente avec les bénéficiaires effectifs déclarés ?","help":"Signaler les écarts entre les déclarations, les statuts, le registre et les informations recueillies.","active":true,"category":"beneficial_owner","question_type":"vigilance_control","commentRequiredOn":["no"]},
      {"id":"q10","label":"Un bénéficiaire effectif, dirigeant ou personne liée est-il une personne politiquement exposée (PPE) ?","help":"Préciser la fonction, le lien éventuel et les mesures de vigilance renforcée envisagées, sans collecter de données excessives.","active":true,"category":"beneficial_owner","question_type":"risk_factor","commentRequiredOn":["yes"]},
      {"id":"q11","label":"Les dirigeants ou bénéficiaires effectifs résident-ils dans un pays différent de celui du siège ou dans une zone présentant un risque accru ?","help":"Préciser les pays de résidence et les éléments objectifs justifiant l'analyse.","active":true,"category":"directors","question_type":"risk_factor"},
      {"id":"q12","label":"L'origine des fonds et, lorsque cela est pertinent, l'origine du patrimoine mobilisé sont-elles identifiées et cohérentes avec la situation du client ?","help":"Décrire les éléments obtenus et les éventuelles incohérences à approfondir.","active":true,"category":"operations","question_type":"vigilance_control","commentRequiredOn":["no"]},
      {"id":"q13","label":"Les opérations habituelles de l'entité sont-elles complexes, atypiques, sans justification économique apparente ou sans cohérence avec son activité ?","help":"Décrire les opérations, montants, contreparties et explications obtenues.","active":true,"category":"operations","question_type":"risk_factor","commentRequiredOn":["yes"]},
      {"id":"q14","label":"L'entité recourt-elle à des intermédiaires, paiements de tiers ou circuits financiers inhabituels qui rendent difficile l'identification du donneur d'ordre ou du bénéficiaire ?","help":"Identifier les intermédiaires, les circuits et la justification économique.","active":true,"category":"operations","question_type":"risk_factor","commentRequiredOn":["yes"]}
    ]$q$::jsonb;
    select exists (
      select 1 from jsonb_array_elements(v_new) n
      where not exists (select 1 from jsonb_array_elements(v_questions) q where q->>'id' = n->>'id')
    ) into v_missing;
    if v_missing then
      select coalesce(jsonb_agg(q order by ord), '[]'::jsonb) into v_questions
      from (
        select value as q, ordinality as ord from jsonb_array_elements(v_questions) with ordinality
        union all
        select newq.value as q, 1000 + newq.ordinality as ord
        from jsonb_array_elements(v_new) with ordinality as newq(value, ordinality)
        where not exists (select 1 from jsonb_array_elements(r.questions) oldq where oldq->>'id' = newq.value->>'id')
      ) merged;
      v_norm := public.lcbft_normalize_template_questions(v_questions);
      insert into public.lcbft_questionnaire_templates
        (portefeuille_id, version, title, questions, change_note, created_by_user_id, created_by_name)
      values
        (r.portefeuille_id, r.version + 1, r.title, v_norm,
         'Ajout des questions standard LCB-FT q07 à q14 (modèle 14 questions)', null,
         'Mise à niveau Novacab Process');
    end if;
  end loop;
end $$;

comment on function public.lcbft_ensure_template() is 'Crée le modèle LCB-FT standard en 14 questions lorsqu aucun modèle n existe.';
