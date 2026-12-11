import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAgoCollaboratorStats,isAgoCompleted,summarizeAgoRows} from '../src/ageAgo/metrics.js';
const person={user_id:'u1',team_member_id:'t1',display_name:'Camille Martin'};
test('une AGO n’est finalisée qu’après PV archivé, transmission collaborateur et validation administrative',()=>{
 const row={profile:{annualAssemblyApplicable:true,depositRequired:true},record:{agoStatut:'tenue',depose:false,workflow:{pv_archive:true},collaboratorSubmission:{status:'submitted'},adminValidation:{status:'validated'},_validationRequired:true}};
 assert.equal(isAgoCompleted(row),true);
 const stats=summarizeAgoRows([row]);assert.equal(stats.done,1);assert.equal(stats.pending,0);assert.equal(stats.depositPending,1);
 const notValidated={...row,record:{...row.record,adminValidation:{status:'pending'}}};
 assert.equal(isAgoCompleted(notValidated),false);assert.equal(summarizeAgoRows([notValidated]).pending,1);
});

test('les AGO historiques déjà tenues restent finalisées sans être soumises rétroactivement au workflow quatre-yeux',()=>{
 const legacy={profile:{annualAssemblyApplicable:true,depositRequired:false},record:{ago:true,agoStatut:'tenue'}};
 assert.equal(isAgoCompleted(legacy),true);
 assert.equal(summarizeAgoRows([legacy]).done,1);
 const newProcedure={...legacy,record:{ago:true,agoStatut:'tenue',_validationRequired:true}};
 assert.equal(isAgoCompleted(newProcedure),false);
});

test('une AGO non tenue reste à faire et une SCI non concernée sort du dénominateur',()=>{
 const rows=[{profile:{annualAssemblyApplicable:true,depositRequired:true},record:{agoStatut:'a_suivre'},isLate:true},{profile:{annualAssemblyApplicable:false,forcedStatus:'non_concerne'},record:{agoStatut:'non_concerne'}}];
 const stats=summarizeAgoRows(rows);assert.equal(stats.total,1);assert.equal(stats.pending,1);assert.equal(stats.notConcerned,1);assert.equal(stats.late,1);
});
test('la répartition admin affecte une AGO au collaborateur principal sans double compte',()=>{
 const rows=[{client:{id:'c1',responsableId:'t1',responsableName:'Camille Martin'},profile:{annualAssemblyApplicable:true,depositRequired:false},record:{agoStatut:'tenue',workflow:{pv_archive:true},collaboratorSubmission:{status:'submitted'},adminValidation:{status:'validated'}}},{client:{id:'c2',responsableId:'t1',responsableName:'Camille Martin'},profile:{annualAssemblyApplicable:true,depositRequired:false},record:{agoStatut:'a_suivre'},isLate:true}];
 const result=buildAgoCollaboratorStats(rows,[person]);assert.equal(result.length,1);assert.equal(result[0].name,'Camille Martin');assert.equal(result[0].total,2);assert.equal(result[0].done,1);assert.equal(result[0].pending,1);assert.equal(result[0].late,1);
});
test('les affectations historiques par nom restent séparées des dossiers non attribués',()=>{
 const rows=[{client:{id:'c1',responsableName:'Camille'},profile:{annualAssemblyApplicable:true,depositRequired:false},record:{agoStatut:'tenue'}},{client:{id:'c2',responsableName:'Alex'},profile:{annualAssemblyApplicable:true,depositRequired:false},record:{agoStatut:'a_suivre'}}];
 const result=buildAgoCollaboratorStats(rows,[]);assert.equal(result.length,2);assert.deepEqual(result.map(x=>x.name).sort(),['Alex','Camille']);
});
test('la vue AGE / AGO affiche le pilotage annuel et réserve le suivi par collaborateur aux profils globaux',async()=>{
 const fs=await import('node:fs');const page=fs.readFileSync(new URL('../src/ageAgo/AgeAgoPage.jsx',import.meta.url),'utf8');
 assert.match(page,/Suivi par collaborateur/);assert.match(page,/pilotage_list_portfolio_collaborators_v2/);assert.match(page,/canSeeTeam&&/);assert.match(page,/Détail des procédures/);assert.match(page,/Transmettre à l’administration/);assert.match(page,/Valider la clôture/);assert.match(page,/statusFilter/);
});
