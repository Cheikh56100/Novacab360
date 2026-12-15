-- Sépare les deux signatures du mandat EBICS pour permettre un suivi indépendant.
begin;

-- Modèles EBICS : décale les étapes suivantes sans collision sur la contrainte d'unicité.
update public.pilotage_procedure_template_steps s
   set position = s.position + 1000
  from public.pilotage_procedure_templates t
 where s.template_id=t.id and t.category='ebics' and s.position>=3
   and exists (select 1 from public.pilotage_procedure_template_steps sig
                where sig.template_id=s.template_id and sig.position=2
                  and sig.title ilike '%signature%client%expert%');
update public.pilotage_procedure_template_steps s
   set position = s.position - 999
  from public.pilotage_procedure_templates t
 where s.template_id=t.id and t.category='ebics' and s.position>=1003;
update public.pilotage_procedure_template_steps s
   set title='Obtenir la signature du client',
       description='Faire signer le mandat EBICS par le client.'
  from public.pilotage_procedure_templates t
 where s.template_id=t.id and t.category='ebics' and s.position=2
   and s.title ilike '%signature%client%expert%';
insert into public.pilotage_procedure_template_steps
  (template_id,title,description,position,is_required,weight,default_due_days)
select s.template_id,'Obtenir la signature de l’expert-comptable',
       'Faire signer le mandat EBICS par l’expert-comptable.',3,s.is_required,s.weight,s.default_due_days
  from public.pilotage_procedure_template_steps s
  join public.pilotage_procedure_templates t on t.id=s.template_id and t.category='ebics'
 where s.position=2 and s.title='Obtenir la signature du client'
   and not exists (select 1 from public.pilotage_procedure_template_steps x
                    where x.template_id=s.template_id
                      and x.title='Obtenir la signature de l’expert-comptable');

-- Procédures déjà créées : conserve le statut de l'ancienne étape pour les deux signataires.
update public.pilotage_procedure_steps s
   set position=s.position+1000
  from public.pilotage_procedures p
 where p.id=s.procedure_id and p.category='ebics' and s.position>2
   and exists (select 1 from public.pilotage_procedure_steps sig
                where sig.procedure_id=s.procedure_id and sig.position=2
                  and sig.title ilike '%signature%client%expert%');
update public.pilotage_procedure_steps s
   set position=s.position-999
  from public.pilotage_procedures p
 where p.id=s.procedure_id and p.category='ebics' and s.position>=1003;
update public.pilotage_procedure_steps s
   set title='Obtenir la signature du client',
       description='Faire signer le mandat EBICS par le client.',
       status=case when exists (
         select 1 from public.pilotage_procedure_events e
          where e.procedure_id=s.procedure_id
            and e.event_type='imported'
            and e.payload->>'source'='tableau_ebics_2026-11-12'
       ) then 'todo' else s.status end,
       completed_at=case when exists (
         select 1 from public.pilotage_procedure_events e
          where e.procedure_id=s.procedure_id
            and e.event_type='imported'
            and e.payload->>'source'='tableau_ebics_2026-11-12'
       ) then null else s.completed_at end
  from public.pilotage_procedures p
 where p.id=s.procedure_id and p.category='ebics' and s.position=2
   and s.title ilike '%signature%client%expert%';
insert into public.pilotage_procedure_steps
  (procedure_id,source_template_step_id,title,description,position,is_required,weight,status,
   owner_user_id,due_date,completed_at,evidence_path,notes)
select s.procedure_id,s.source_template_step_id,
       'Obtenir la signature de l’expert-comptable',
       'Faire signer le mandat EBICS par l’expert-comptable.',s.position+1,s.is_required,s.weight,
       s.status,s.owner_user_id,s.due_date,s.completed_at,s.evidence_path,s.notes
  from public.pilotage_procedure_steps s
  join public.pilotage_procedures p on p.id=s.procedure_id and p.category='ebics'
 where s.position=2 and s.title='Obtenir la signature du client'
   and not exists (select 1 from public.pilotage_procedure_steps x
                    where x.procedure_id=s.procedure_id
                      and x.title='Obtenir la signature de l’expert-comptable');
commit;
