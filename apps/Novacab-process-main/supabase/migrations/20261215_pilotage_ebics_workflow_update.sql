-- Mise à jour du déroulé du modèle EBICS selon la procédure métier validée.
-- Les étapes déjà copiées dans des procédures clients existantes ne sont pas modifiées.
begin;

with ebics_templates as (
  select id from public.pilotage_procedure_templates where code = 'EBICS'
), removed as (
  delete from public.pilotage_procedure_template_steps s
  using ebics_templates t
  where s.template_id = t.id
  returning s.template_id
), steps(position, title, description) as (
  values
    (0, 'Récupérer le RIB auprès du client', 'Obtenir le relevé d’identité bancaire nécessaire à la préparation du dossier EBICS.'),
    (1, 'Préparer le mandat EBICS', 'Préparer le mandat à partir des informations bancaires et du dossier client.'),
    (2, 'Obtenir la signature du client et de l’expert-comptable', 'Vérifier que le mandat est signé par les deux parties avant tout envoi.'),
    (3, 'Envoyer le mandat signé à la banque', 'Transmettre le mandat complet et signé à la banque et conserver la preuve d’envoi.'),
    (4, 'Confirmer l’activation de l’EBICS', 'Suivre le retour de la banque et confirmer que le service EBICS est effectivement activé.')
)
insert into public.pilotage_procedure_template_steps(template_id, title, description, position, is_required, weight)
select t.id, s.title, s.description, s.position, true, 1
from ebics_templates t cross join steps s;

commit;
