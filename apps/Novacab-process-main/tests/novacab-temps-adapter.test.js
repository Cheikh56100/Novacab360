import test from 'node:test';
import assert from 'node:assert/strict';
import { mondayOfEntryDate, toValidatedProfitabilityEntries } from '../src/strategic/novacabTempsAdapter.js';

test('calcule le lundi ISO de la semaine sans dépendre du fuseau local',()=>{
  assert.equal(mondayOfEntryDate('2026-12-19'),'2026-12-14');
  assert.equal(mondayOfEntryDate('2026-12-14'),'2026-12-14');
});

test('ne transmet à la rentabilité que les heures client d’une semaine validée par le collaborateur',()=>{
  const rows=toValidatedProfitabilityEntries({
    entries:[
      {id:'a',owner_id:'u1',entry_date:'2026-12-14',client_id:'c1',activity_scope:'client',duration_minutes:90,is_billable:true},
      {id:'b',owner_id:'u1',entry_date:'2026-12-15',client_id:'c1',activity_scope:'client',duration_minutes:60,is_billable:false},
      {id:'c',owner_id:'u1',entry_date:'2026-12-16',client_id:null,activity_scope:'internal',duration_minutes:30,is_billable:false},
      {id:'d',owner_id:'u2',entry_date:'2026-12-14',client_id:'c1',activity_scope:'client',duration_minutes:45,is_billable:true},
    ],
    validations:[{owner_id:'u1',week_start:'2026-12-14',is_complete:false}],
    teamMembers:[{id:'m1',auth_user_id:'u1'}],
  });
  assert.equal(rows.length,3);
  assert.equal(rows[0].team_member_id,'m1');
  assert.equal(rows[0].status,'validated');
  assert.equal(rows[1].team_member_id,'m1');
  assert.equal(rows[2].activity_scope,'internal');
  assert.equal(rows[1].billable,false);
});

test('conserve les heures internes validées pour le taux d’utilisation et exclut les semaines sans validation',()=>{
  const rows=toValidatedProfitabilityEntries({
    entries:[
      {id:'internal',owner_id:'u1',entry_date:'2026-12-14',client_id:null,activity_scope:'internal',duration_minutes:60},
      {id:'not-validated',owner_id:'u1',entry_date:'2026-12-21',client_id:'c1',activity_scope:'client',duration_minutes:60},
    ],
    validations:[{owner_id:'u1',week_start:'2026-12-14',is_complete:true}],
    teamMembers:[{id:'m1',auth_user_id:'u1'}],
  });
  assert.equal(rows.length,1);
  assert.equal(rows[0].activity_scope,'internal');
});

import { summarizeValidatedTime, groupValidatedTimeByMission, getTimeBudgetStatus } from '../src/strategic/timeUtilization.js';

test('mesure le temps facturable, non facturable client et les activités internes',()=>{
  const entries=[
    {status:'validated',work_date:'2026-02-02',activity_scope:'client',billable:true,duration_minutes:120,client_id:'c1',mission_task_id:'m1'},
    {status:'validated',work_date:'2026-02-03',activity_scope:'client',billable:false,duration_minutes:60,client_id:'c1',mission_task_id:'m1'},
    {status:'validated',work_date:'2026-02-04',activity_scope:'internal',billable:false,duration_minutes:90,internal_category:'formation'},
  ];
  const summary=summarizeValidatedTime(entries,[{week_start:'2026-02-02',expected_minutes:210}],2026);
  assert.equal(summary.totalMinutes,270);
  assert.equal(summary.billableMinutes,120);
  assert.equal(summary.nonBillableClientMinutes,60);
  assert.equal(summary.internalMinutes,90);
  assert.equal(summary.utilizationRate,120/270);
  assert.equal(summary.internalByCategory[0].category,'formation');
});

test('regroupe les heures validées par mission en séparant facturable et non facturable',()=>{
  const rows=groupValidatedTimeByMission([
    {status:'validated',activity_scope:'client',client_id:'c1',mission_task_id:'m1',mission_label:'Comptabilité',duration_minutes:120,billable:true},
    {status:'validated',activity_scope:'client',client_id:'c1',mission_task_id:'m1',mission_label:'Comptabilité',duration_minutes:30,billable:false},
  ]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].minutes,150);
  assert.equal(rows[0].billableMinutes,120);
  assert.equal(rows[0].nonBillableMinutes,30);
});


test('déclenche une alerte à 80 % et un dépassement à partir de 100 % du budget horaire',()=>{
  assert.deepEqual(getTimeBudgetStatus(600,479),{percent:479/600*100,remainingMinutes:121,status:'good',label:'Dans le budget'});
  assert.equal(getTimeBudgetStatus(600,480).label,'Seuil 80 % atteint');
  assert.equal(getTimeBudgetStatus(600,720).label,'Dépassement');
  assert.equal(getTimeBudgetStatus(0,20).status,'missing');
});
