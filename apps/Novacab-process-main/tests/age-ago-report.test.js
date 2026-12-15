import test from 'node:test';
import assert from 'node:assert/strict';
import {buildComprehensiveReport,COMPREHENSIVE_MODULES} from '../src/procedures/comprehensiveReport.js';
test('AGE / AGO figure dans les rapports du cabinet et par collaborateur',()=>{
 const clients=[{id:'c1',nom:'SOCIETE A',formeJuridique:'SARL',statutDossier:'actif',dateCloture:'2025-12-31',responsableName:'Camille'}];
 const collaborators=[{team_member_id:'t1',display_name:'Camille'}];
 const modules={agoRecords:[{id:'a1',client_id:'c1',exercise_year:2025,record:{agoStatut:'tenue',depose:true,depositRequired:true,deadline:'2026-06-30',workflow:{pv_archive:true},collaboratorSubmission:{status:'submitted'},adminValidation:{status:'validated'}}}]};
 const report=buildComprehensiveReport({clients,collaborators,modules,today:'2026-05-01'});
 assert.ok(COMPREHENSIVE_MODULES.some(m=>m.key==='age_ago'&&m.label==='AGE / AGO'));
 const metric=report.moduleStats.find(m=>m.key==='age_ago');
 assert.equal(metric.total,1);assert.equal(metric.done,1);
 assert.equal(report.collaborators[0].modules.find(m=>m.key==='age_ago').done,1);
});
test('SCI conservée dans le rapport mais marquée non concernée et exclue des procédures à réaliser',()=>{
 const clients=[{id:'sci1',nom:'SCI TEST',formeJuridique:'SCI',statutDossier:'actif',dateCloture:'2025-12-31'}];
 const report=buildComprehensiveReport({clients,modules:{agoRecords:[{client_id:'sci1',exercise_year:2025,record:{agoStatut:'tenue',depositRequired:false}}]}});
 const metric=report.moduleStats.find(m=>m.key==='age_ago');assert.equal(metric.total,0);assert.equal(metric.done,0);assert.equal(metric.notConcerned,1);assert.equal(report.dossierRows[0].ageAgo[0].status,'not_applicable');
});
test('les dossiers EI exclus du suivi Novacab ne sont pas comptés comme procédure AGE / AGO',()=>{
 const clients=[{id:'ei1',nom:'EI TEST',formeJuridique:'EI',statutDossier:'actif'}];
 const report=buildComprehensiveReport({clients,modules:{agoRecords:[{client_id:'ei1',exercise_year:2025,record:{agoStatut:'a_suivre'}}]}});
 const metric=report.moduleStats.find(m=>m.key==='age_ago');assert.equal(metric.total,0);assert.equal(metric.done,0);
});

test('une SCI est visible comme non concernée même sans historique AGE / AGO enregistré',()=>{
 const clients=[{id:'sci2',nom:'SCI SANS HISTORIQUE',formeJuridique:'SCI',statutDossier:'actif',dateCloture:'2025-12-31'}];
 const report=buildComprehensiveReport({clients,modules:{}});
 const metric=report.moduleStats.find(m=>m.key==='age_ago');
 assert.equal(metric.total,0);assert.equal(metric.notConcerned,1);
 assert.equal(report.dossierRows[0].ageAgo[0].status,'not_applicable');
});
