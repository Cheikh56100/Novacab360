import test from 'node:test';
import assert from 'node:assert/strict';
import { mapSharedTaskToCompta, toSharedTaskPayload } from '../src/index.js';
test('mapping tâche partagée vers modèle applicatif',()=>{const task=mapSharedTaskToCompta({id:'t1',portefeuille_id:'p1',title:'Réviser',status:'in_progress',priority:'high'});assert.equal(task.nom,'Réviser');assert.equal(task.statut,'en_cours');assert.equal(task.priorite,'haute');});
test('conversion du modèle applicatif vers payload partagé',()=>{const p=toSharedTaskPayload({nom:'TVA',statut:'a_faire',priorite:'urgente'},'p1','u1');assert.equal(p.title,'TVA');assert.equal(p.portefeuille_id,'p1');assert.equal(p.status,'to_do');assert.equal(p.priority,'urgent');});
