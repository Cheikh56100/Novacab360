-- Modèles de démarrage du moteur de procédures.
-- À appliquer uniquement après 20261210_pilotage_procedure_engine.sql.
-- Un jeu de modèles est créé par portefeuille, sans modifier les données Novacab.
begin;

with owners as (
  select distinct on (portefeuille_id) portefeuille_id::text as portefeuille_id, auth_user_id
  from public.team
  where portefeuille_id is not null and auth_user_id is not null and coalesce(statut, 'actif') = 'actif'
  order by portefeuille_id, auth_user_id
), seed(code,name,description,category,steps) as (
  values
  ('EBICS','Mise en place EBICS','Ouverture et validation des échanges bancaires.','ebics',array['Récupérer le RIB auprès du client','Préparer le mandat EBICS','Obtenir la signature du client et de l’expert-comptable','Envoyer le mandat signé à la banque','Confirmer l’activation de l’EBICS']),
  ('BOX','Mise en place de la Box','Activation de l’espace documentaire et des accès.','box',array['Définir les utilisateurs','Créer les accès','Déposer les premiers documents','Vérifier les notifications et droits']),
  ('FACTURATION_ELECTRONIQUE','Activation facturation électronique','Activation et vérification du compte de facturation électronique.','facturation_electronique',array['Vérifier les informations de l’entreprise','Choisir la plateforme agréée','Créer ou activer le compte','Vérifier les flux','Confirmer l’activation']),
  ('REPRISE','Reprise de dossier','Organisation du transfert et contrôle du dossier repris.','reprise',array['Demander les pièces au prédécesseur','Contrôler les pièces reçues','Récupérer les accès','Contrôler les soldes et historiques','Valider la reprise']),
  ('FIN_MISSION','Fin de mission','Clôture, restitution et archivage du dossier.','fin_mission',array['Notifier la fin de mission','Organiser la restitution','Transmettre les éléments','Révoquer les accès','Archiver le dossier']),
  ('ENGAGEMENT','Mise en place lettre de mission','Suivi de la formalisation de la relation client.','engagement',array['Préparer la lettre de mission','Faire valider les conditions','Transmettre au client','Obtenir la signature','Archiver la lettre signée']),
  ('MAINTIEN','Réexamen annuel de mission','Révision périodique de la relation et décision de poursuite.','maintien',array['Mettre à jour les informations client','Réexaminer les risques','Vérifier les diligences','Formaliser la décision','Notifier et archiver la décision']))
insert into public.pilotage_procedure_templates(portefeuille_id,code,name,description,category,created_by,updated_by)
select o.portefeuille_id,s.code,s.name,s.description,s.category,o.auth_user_id,o.auth_user_id
from owners o cross join seed s
on conflict(portefeuille_id,code) do nothing;

with seed(code,steps) as (
  values
  ('EBICS',array['Récupérer le RIB auprès du client','Préparer le mandat EBICS','Obtenir la signature du client et de l’expert-comptable','Envoyer le mandat signé à la banque','Confirmer l’activation de l’EBICS']),
  ('BOX',array['Définir les utilisateurs','Créer les accès','Déposer les premiers documents','Vérifier les notifications et droits']),
  ('FACTURATION_ELECTRONIQUE',array['Vérifier les informations de l’entreprise','Choisir la plateforme agréée','Créer ou activer le compte','Vérifier les flux','Confirmer l’activation']),
  ('REPRISE',array['Demander les pièces au prédécesseur','Contrôler les pièces reçues','Récupérer les accès','Contrôler les soldes et historiques','Valider la reprise']),
  ('FIN_MISSION',array['Notifier la fin de mission','Organiser la restitution','Transmettre les éléments','Révoquer les accès','Archiver le dossier']),
  ('ENGAGEMENT',array['Préparer la lettre de mission','Faire valider les conditions','Transmettre au client','Obtenir la signature','Archiver la lettre signée']),
  ('MAINTIEN',array['Mettre à jour les informations client','Réexaminer les risques','Vérifier les diligences','Formaliser la décision','Notifier et archiver la décision']))
insert into public.pilotage_procedure_template_steps(template_id,title,position,is_required,weight)
select t.id, s.steps[i], i-1, true, 1
from public.pilotage_procedure_templates t
join seed s on s.code=t.code
cross join lateral generate_subscripts(s.steps,1) as gs(i)
where not exists(select 1 from public.pilotage_procedure_template_steps x where x.template_id=t.id and x.position=gs.i-1);
commit;
