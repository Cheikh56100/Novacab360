-- Scénario de test de la migration 20261112_pilotage_lcbft_questionnaire.sql (≈50 assertions).
-- Voir run-local.sh. Chaque ligne « ok  - … » est une assertion réussie ; la première erreur arrête le script.
\set ON_ERROR_STOP on
create schema tst;
create function tst.ok(cond boolean, msg text) returns void language plpgsql as $$ begin if not cond then raise exception 'ÉCHEC: %', msg; end if; raise notice 'ok  - %', msg; end $$;
-- exécute sql et vérifie qu'il échoue avec un message contenant pat
create function tst.fails(sql text, pat text, msg text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then
    if sqlerrm like '%'||pat||'%' then raise notice 'ok  - % (%)', msg, left(sqlerrm,70); return; end if;
    raise exception 'ÉCHEC: % — message inattendu: %', msg, sqlerrm;
  end;
  raise exception 'ÉCHEC: % — aucune erreur levée', msg;
end $$;
grant usage on schema tst to authenticated; grant execute on all functions in schema tst to authenticated;

insert into public.team(auth_user_id,nom,role,portefeuille_id) values
 ('00000000-0000-0000-0000-00000000000a','Alice Collab','collaborateur','P1'),
 ('00000000-0000-0000-0000-00000000000b','Bob Associé','associe','P1'),
 ('00000000-0000-0000-0000-00000000000c','Carla Autre','associe','P2');
insert into public.clients(id,portefeuille_id,data) values (1,'P1','{"nom":"ACME"}');

-- ===== Alice (collaboratrice)
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-00000000000a',false);
insert into public.lcbft_cases(client_id) values ('1');
select tst.ok((select count(*) from public.lcbft_cases)=1,'Alice voit son dossier');

select tst.ok((select jsonb_array_length(questions) from public.lcbft_ensure_template())=6,'modèle de base = 6 questions');
select tst.ok((select version from public.lcbft_ensure_template())=1,'modèle v1');

select tst.fails($$select public.lcbft_template_publish('[]'::jsonb,'x')$$,'réservée','collaborateur ne peut pas publier le modèle');

-- écriture directe interdite
select tst.fails($$insert into public.lcbft_questionnaires(case_id,portefeuille_id,version_number,template_version,questions) select id,'P1',9,1,'[]' from public.lcbft_cases$$,'permission denied','insert direct interdit');
select tst.fails($$update public.lcbft_questionnaires set answers='{}'$$,'permission denied','update direct interdit');

-- création
create temp table cx as select id from public.lcbft_cases limit 1; grant all on cx to public;
create temp table qx as select * from public.lcbft_q_create((select id from cx)); grant all on qx to public;
select tst.ok((select version_number=1 and status='draft' and jsonb_array_length(questions)=6 from qx),'questionnaire v1 brouillon, 6 questions');
select tst.fails($$select public.lcbft_q_create((select id from cx))$$,'déjà en cours','pas de second questionnaire ouvert');

-- enregistrement partiel
select public.lcbft_q_save((select id from qx),
  '{"q01":{"answer":"no","comment":"","confirmed":true},"q02":{"answer":"yes","comment":"Filiale à Dubaï","confirmed":true},"zz":{"answer":"yes"}}'::jsonb,
  '[]'::jsonb,'',1);
select tst.ok((select row_version=2 and not (answers ? 'zz') and answers->'q02'->>'answer'='yes' from public.lcbft_questionnaires),'sauvegarde partielle, clé inconnue ignorée, version 2');
select tst.fails($$select public.lcbft_q_save((select id from qx),'{}'::jsonb,'[]'::jsonb,'',1)$$,'modifié entre-temps','conflit de version détecté');
-- no-op : pas de nouvelle version
select public.lcbft_q_save((select id from qx),(select answers from public.lcbft_questionnaires),'[]'::jsonb,'',2);
select tst.ok((select row_version from public.lcbft_questionnaires)=2,'enregistrement identique = no-op');
select tst.fails($$select public.lcbft_q_save((select id from qx),'{"q01":{"answer":"maybe"}}'::jsonb,'[]'::jsonb,'',2)$$,'Réponse invalide','réponse hors oui/non/na refusée');
select tst.fails($$select public.lcbft_q_save((select id from qx),'{}'::jsonb,'[{"id":"q99","label":"Question piratée"}]'::jsonb,'',2)$$,'invalide','id de question custom invalide refusé');

-- question propre au dossier + modification de réponse
select public.lcbft_q_save((select id from qx),
  '{"q01":{"answer":"no","comment":"","confirmed":true},"q02":{"answer":"no","comment":"Revu : clôturée","confirmed":true}}'::jsonb,
  '[{"id":"x_abc123","label":"Le client a-t-il des bénéficiaires effectifs étrangers ?","help":""}]'::jsonb,'Note générale',2);
select tst.ok((select row_version=3 and jsonb_array_length(custom_questions)=1 from public.lcbft_questionnaires),'question propre ajoutée');

-- soumission incomplète
select tst.fails($$select public.lcbft_q_transition((select id from qx),'submit')$$,'incomplet','soumission refusée tant que incomplet');

-- compléter
select public.lcbft_q_save((select id from qx),
  '{"q01":{"answer":"no","confirmed":true},"q02":{"answer":"no","comment":"Revu","confirmed":true},"q03":{"answer":"na","comment":"Aucun flux","confirmed":true},"q04":{"answer":"no","confirmed":true},"q05":{"answer":"no","confirmed":true},"q06":{"answer":"no","confirmed":true},"x_abc123":{"answer":"no","confirmed":true}}'::jsonb,
  '[{"id":"x_abc123","label":"Le client a-t-il des bénéficiaires effectifs étrangers ?","help":""}]'::jsonb,'Note générale',3);
select public.lcbft_q_transition((select id from qx),'submit');
select tst.ok((select status='pending_validation' from public.lcbft_questionnaires),'soumis');
select tst.fails($$select public.lcbft_q_save((select id from qx),'{}'::jsonb,'[]'::jsonb,'',5)$$,'verrouillé','sauvegarde interdite une fois soumis');
select tst.fails($$select public.lcbft_q_transition((select id from qx),'validate')$$,'Réservé','collaborateur ne valide pas');

-- ===== Autre cabinet
select set_config('request.jwt.sub','00000000-0000-0000-0000-00000000000c',false);
select tst.ok((select count(*) from public.lcbft_questionnaires)=0,'cabinet P2 ne voit rien');
select tst.ok((select count(*) from public.lcbft_questionnaire_events)=0,'cabinet P2 ne voit aucun événement');
select tst.fails($$select public.lcbft_q_transition((select id from qx),'validate')$$,'introuvable','cabinet P2 ne peut pas valider');
select public.lcbft_ensure_template();
select tst.ok((select count(*) from public.lcbft_questionnaire_templates)=1 and (select portefeuille_id from public.lcbft_questionnaire_templates)='P2','P2 a son propre modèle, isolé de P1');

-- ===== Bob (associé) : refus puis validation
select set_config('request.jwt.sub','00000000-0000-0000-0000-00000000000b',false);
select tst.fails($$select public.lcbft_q_transition((select id from qx),'reject','non')$$,'obligatoire','refus sans motif impossible');
select public.lcbft_q_transition((select id from qx),'reject','Précisez la filiale étrangère');
select tst.ok((select status='draft' and submitted_by_user_id is null from public.lcbft_questionnaires),'refus => retour en brouillon');
-- Alice corrige et resoumet
select set_config('request.jwt.sub','00000000-0000-0000-0000-00000000000a',false);
select public.lcbft_q_save((select id from qx),(select answers||'{"q02":{"answer":"yes","comment":"Filiale à Dubaï, activité de holding","confirmed":true}}' from public.lcbft_questionnaires),(select custom_questions from public.lcbft_questionnaires),'Note générale',(select row_version from public.lcbft_questionnaires));
select public.lcbft_q_transition((select id from qx),'submit');
-- Alice retire puis resoumet
select public.lcbft_q_transition((select id from qx),'withdraw','Oubli');
select tst.ok((select status='draft' from public.lcbft_questionnaires),'retrait => brouillon');
select public.lcbft_q_transition((select id from qx),'submit');
select set_config('request.jwt.sub','00000000-0000-0000-0000-00000000000b',false);
select public.lcbft_q_transition((select id from qx),'validate','Conforme');
select tst.ok((select status='validated' and validated_by_name='Bob Associé' from public.lcbft_questionnaires),'validé par Bob');
select tst.fails($$update public.lcbft_questionnaires set general_comment='hack'$$,'permission denied','questionnaire validé non modifiable (droits)');
select tst.fails($$select public.lcbft_q_save((select id from qx),'{}'::jsonb,'[]'::jsonb,'',9)$$,'verrouillé','questionnaire validé non modifiable (RPC)');

-- ===== Quatre yeux : Bob saisit lui-même => ne peut pas valider
-- (on teste plus bas avec une révision créée et soumise par Bob)
-- ===== Révision
select tst.fails($$select public.lcbft_q_create((select id from cx))$$,'motif','révision sans motif refusée');
create temp table qr as select * from public.lcbft_q_create((select id from cx),'Révision annuelle 2027'); grant all on qr to public;
select tst.ok((select version_number=2 and revision_of=(select id from qx) and revision_reason='Révision annuelle 2027' from qr),'révision v2 liée à v1');
select tst.ok((select count(*)=7 and bool_and(not (v->>'confirmed')::boolean) from public.lcbft_questionnaires q, jsonb_each(q.answers) e(k,v) where q.id=(select id from qr)),'réponses reprises mais à reconfirmer');
-- soumission refusée tant que non reconfirmé
select tst.fails($$select public.lcbft_q_transition((select id from qr),'submit')$$,'à confirmer','soumission impossible sans reconfirmation');
-- Bob reconfirme tout et soumet, puis tente de valider
select public.lcbft_q_save((select id from qr),(select jsonb_object_agg(k, v||'{"confirmed":true}') from public.lcbft_questionnaires q, jsonb_each(q.answers) e(k,v) where q.id=(select id from qr)),(select custom_questions from public.lcbft_questionnaires where id=(select id from qr)),'',1);
select public.lcbft_q_transition((select id from qr),'submit');
select tst.fails($$select public.lcbft_q_transition((select id from qr),'validate')$$,'quatre yeux','auteur ne valide pas sa propre soumission');
-- règle assouplie par le cabinet

reset role; insert into public.ldm_settings(portefeuille_id,allow_self_approval) values ('P1',true);
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-00000000000b',false);
select public.lcbft_q_transition((select id from qr),'validate');
select tst.ok((select status='superseded' from public.lcbft_questionnaires where version_number=1),'v1 remplacée (superseded) à la validation de v2');
select tst.ok((select status='validated' from public.lcbft_questionnaires where version_number=2),'v2 validée (auto-validation autorisée par le cabinet)');
select tst.ok((select count(*) from public.lcbft_questionnaires where status='validated')=1,'une seule version validée');

-- ===== Modèle du cabinet : personnalisation
select tst.fails($$select public.lcbft_template_publish((select questions from public.lcbft_ensure_template()),'pas de changement')$$,'Aucune modification','publication identique refusée');
select tst.fails($$select public.lcbft_template_publish((select questions from public.lcbft_ensure_template()) - 0,'')$$,'note','note obligatoire');
select tst.fails($$select public.lcbft_template_publish((select questions from public.lcbft_ensure_template()) - 5,'Suppression q06')$$,'supprimée','suppression d''une question interdite (désactivation seulement)');
select tst.fails($$select public.lcbft_template_publish('[{"id":"q01","label":"ab","active":true}]'::jsonb,'Intitulé trop court')$$,'Intitulé','intitulé trop court refusé');
select tst.fails($$select public.lcbft_template_publish((select jsonb_agg(x||'{"active":false}') from jsonb_array_elements((select questions from public.lcbft_ensure_template())) x),'Tout désactiver')$$,'active','au moins une question active');
select public.lcbft_template_publish(
  (select jsonb_agg(case when x->>'id'='q04' then x||'{"active":false}'::jsonb when x->>'id'='q01' then x||'{"commentRequiredOn":["yes"]}'::jsonb else x end) from jsonb_array_elements((select questions from public.lcbft_ensure_template())) x)
  || '[{"id":"q_nouv01","label":"Le client est-il une PPE (personne politiquement exposée) ?","help":"Vérifier les listes officielles","active":true,"commentRequiredOn":["yes"]}]'::jsonb,
  'Désactivation q04, ajout PPE');
select tst.ok((select version=2 and jsonb_array_length(questions)=7 from public.lcbft_ensure_template()),'modèle v2 publié (7 questions dont 1 désactivée)');
select tst.fails($$update public.lcbft_questionnaire_templates set title='x'$$,'permission denied','modèle non modifiable directement');

-- Révision v3 : prend le nouveau modèle (6 questions actives) ; l'ancienne v2 garde le sien (6 q. dont q04)
select set_config('request.jwt.sub','00000000-0000-0000-0000-00000000000a',false);
create temp table q3 as select * from public.lcbft_q_create((select id from cx),'Mise à jour du modèle'); grant all on q3 to public;
select tst.ok((select template_version=2 and jsonb_array_length(questions)=6 and not exists (select 1 from jsonb_array_elements(questions) x where x->>'id'='q04') from q3),'v3 utilise le modèle v2 (q04 retirée, PPE ajoutée)');
select tst.ok((select template_version=1 and jsonb_array_length(questions)=6 from public.lcbft_questionnaires where version_number=2),'v2 conserve la photographie du modèle v1');
-- commentaire obligatoire si Oui
select public.lcbft_q_save((select id from q3),(select jsonb_object_agg(k, v||'{"confirmed":true}') from public.lcbft_questionnaires q, jsonb_each(q.answers) e(k,v) where q.id=(select id from q3)) || '{"q_nouv01":{"answer":"yes","comment":"","confirmed":true},"q01":{"answer":"yes","comment":"","confirmed":true}}'::jsonb,(select custom_questions from q3),'',1);
select tst.fails($$select public.lcbft_q_transition((select id from q3),'submit')$$,'commentaire obligatoire','commentaire obligatoire si Oui (règle du modèle)');

-- ===== Journal
select tst.ok((select count(*) from public.lcbft_questionnaire_events where event_type='ANSWERS_SAVED')>=4,'sauvegardes journalisées');
select tst.ok(exists (select 1 from public.lcbft_questionnaire_events where event_type='ANSWERS_SAVED' and details->'changes' @> '[{"id":"q02"}]'),'détail des changements par question');
select tst.ok(exists (select 1 from public.lcbft_questionnaire_events where event_type='REJECTED' and comment='Précisez la filiale étrangère' and actor_name='Bob Associé'),'refus journalisé avec motif et auteur');
select tst.ok(exists (select 1 from public.lcbft_questionnaire_events where event_type='SUPERSEDED'),'remplacement journalisé');
select tst.ok(exists (select 1 from public.lcbft_questionnaire_events where event_type='REVISION_STARTED' and comment='Mise à jour du modèle'),'révision journalisée avec motif');
select tst.fails($$update public.lcbft_questionnaire_events set comment='x'$$,'permission denied','journal non modifiable (droits)');
reset role;
select tst.fails($$delete from public.lcbft_questionnaire_events$$,'ajout seul','journal non modifiable même pour le propriétaire (trigger)');
select tst.fails($$delete from public.lcbft_questionnaires$$,'ne se supprime pas','questionnaire non supprimable même pour le propriétaire');
select event_type, actor_name, left(coalesce(comment,''),30) comment from public.lcbft_questionnaire_events order by created_at, id;
