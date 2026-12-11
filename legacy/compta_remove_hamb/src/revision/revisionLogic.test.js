import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewCategoriesForClient, cellStatus, cellFraction, normalizeProgressAction, reviewGate, reopenCompletedReview, canValidate, defaultPeriod } from './revisionLogic.js';
const rows = [{ traite:false, controle:false, na:false },{ traite:false, controle:false, na:false }];
test('statut rouge, jaune, vert et gris',()=>{
 assert.equal(cellStatus(rows), 'non_valide');
 assert.equal(cellStatus([{traite:true,controle:false}],true),'en_cours');
 assert.equal(cellStatus([{traite:true,controle:true}],true),'valide');
 assert.equal(cellStatus(rows,false),'hors_periode');
});
test('fraction validée / concernée et tous N/A',()=>{
 assert.equal(cellFraction([{traite:true,controle:true},{na:true}]),'1/1');
 assert.equal(cellStatus([{na:true},{na:true}]),'valide');
 assert.equal(cellFraction([{na:true}]),'0/0');
});
test('Validé sans Fait impossible et décocher Fait retire la validation',()=>{
 assert.ok(normalizeProgressAction(rows[0],'controle',true,{canValidate:true}).error);
 const p=normalizeProgressAction({traite:true,controle:true},'traite',false,{userId:'u'}).patch;
 assert.equal(p.controle,false); assert.equal(p.traite,false);
});
test('N/A exclut les autres cases',()=>{const p=normalizeProgressAction({traite:true,controle:true},'na',true).patch;assert.equal(p.na,true);assert.equal(p.traite,false);assert.equal(p.controle,false);});
test('reviewGate exige tous les mois et la conclusion',()=>{
 assert.equal(reviewGate({commentaire:''},[{status:'valide'}]).canValidate,false);
 assert.equal(reviewGate({commentaire:'RAS'},[{status:'valide'}]).canValidate,true);
});
test('réouverture automatique après modification',()=>{const p=reopenCompletedReview({statut:'termine'},{traite:true});assert.equal(p.statut,'en_cours');assert.equal(p.validated_at,null);});
test('droits de validation conservent le relecteur et les profils direction',()=>{
 assert.equal(canValidate({id:'x'},{relecteur_id:'x'}),true);
 assert.equal(canValidate({id:'x',role:'Expert'},{responsable_id:'x'}),true);
});
test('exercice décalé calculé à partir de la clôture',()=>{assert.deepEqual(defaultPeriod('2022-06-30','2026-11-26'),{date_debut:'2025-07-01',date_fin:'2026-06-30',period_label:'Exercice 2026'});});

test('le suivi salaire désactive la catégorie Salaires et adapte le dénominateur',()=>{
 const enabled=reviewCategoriesForClient(true),disabled=reviewCategoriesForClient(false);
 assert.equal(enabled.length,4); assert.equal(disabled.length,3);
 assert.ok(!enabled.some(x=>x.id==='autres')); assert.ok(enabled.some(x=>x.id==='salaires')); assert.ok(!disabled.some(x=>x.id==='salaires'));
 const rows=disabled.map(()=>({traite:true,controle:true,na:false}));
 assert.equal(cellFraction(rows),'3/3'); assert.equal(cellStatus(rows),'valide');
});
