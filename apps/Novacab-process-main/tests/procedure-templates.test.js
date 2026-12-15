import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const manager=readFileSync(new URL('../src/procedures/TemplateManager.jsx',import.meta.url),'utf8');
const page=readFileSync(new URL('../src/procedures/ProceduresPage.jsx',import.meta.url),'utf8');
const migration=readFileSync(new URL('../supabase/migrations/20261212_pilotage_procedure_template_step_delete.sql',import.meta.url),'utf8');
test('catalogue de modèles : création, modification et activation',()=>{
 assert.match(manager,/pilotage_procedure_templates/);
 assert.match(manager,/pilotage_procedure_templates'\)\.insert/);
 assert.match(manager,/pilotage_procedure_templates'\)\.update/);
 assert.match(manager,/is_active/);
});
test('modèles : étapes ordonnées, obligatoires, pondérées et avec délai cible',()=>{
 for(const field of ['position','is_required','weight','default_due_days']) assert.match(manager,new RegExp(field));
 assert.match(manager,/Ajouter une étape/);
 assert.match(manager,/Retirer cette étape/);
});
test('le catalogue est accessible depuis les procédures et les étapes supprimées ne détruisent pas les procédures existantes',()=>{
 assert.match(page,/Gérer les modèles/);
 assert.match(migration,/ON DELETE SET NULL/i);
 assert.match(migration,/for delete to authenticated/i);
 assert.match(migration,/grant delete/i);
});

test('modèle EBICS : RIB, mandat, double signature, banque puis activation',()=>{
 const seed=readFileSync(new URL('../supabase/migrations/20261211_pilotage_procedure_templates_seed.sql',import.meta.url),'utf8');
 const update=readFileSync(new URL('../supabase/migrations/20261215_pilotage_ebics_workflow_update.sql',import.meta.url),'utf8');
 const expected=['Récupérer le RIB auprès du client','Préparer le mandat EBICS','Obtenir la signature du client et de l’expert-comptable','Envoyer le mandat signé à la banque','Confirmer l’activation de l’EBICS'];
 let previous=-1;
 for(const step of expected){ const position=update.indexOf(step); assert.ok(position>previous,`ordre EBICS incorrect pour : ${step}`); previous=position; assert.ok(seed.includes(step),`étape absente du seed : ${step}`); }
 assert.match(update,/pilotage_procedure_template_steps/);
 assert.doesNotMatch(update,/delete from public\.pilotage_procedure_steps/i);
});
