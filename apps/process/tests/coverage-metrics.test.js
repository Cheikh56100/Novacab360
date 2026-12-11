import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCoverageReport, isProcedureCovered } from '../src/procedures/coverageMetrics.js';

test('EBICS compte une fois par dossier même avec plusieurs banques', () => {
  const result = buildCoverageReport({
    clients: [{id:'c1',statutDossier:'actif',responsableId:'t1'},{id:'c2',statutDossier:'actif',responsableId:'t1'}],
    collaborators: [{team_member_id:'t1',user_id:'u1',display_name:'Alice'}],
    procedures: [
      {client_id:'c1',category:'ebics',status:'completed',ebics_is_active:true,ebics_bank_status:'validated'},
      {client_id:'c1',category:'ebics',status:'completed',ebics_is_active:true,ebics_bank_status:'validated'},
      {client_id:'c2',category:'ebics',status:'in_progress',ebics_is_active:true,ebics_bank_status:'in_progress'}
    ]
  });
  assert.equal(result.cabinet.coverage.find(x=>x.category==='ebics').covered, 1);
  assert.equal(result.cabinet.coverage.find(x=>x.category==='ebics').total, 2);
  assert.equal(result.collaborators[0].coverage.find(x=>x.category==='ebics').covered, 1);
});

test('les dossiers inactifs/transfert et les procédures suspendues sont exclus', () => {
  const result = buildCoverageReport({
    clients: [{id:'a',statutDossier:'actif'},{id:'i',statutDossier:'inactif'},{id:'t',statutDossier:'transfert'}],
    procedures: [
      {client_id:'a',category:'box',status:'suspended'},
      {client_id:'i',category:'box',status:'completed'},
      {client_id:'t',category:'box',status:'completed'}
    ]
  });
  const box = result.cabinet.coverage.find(x=>x.category==='box');
  assert.equal(result.activeClients, 1);
  assert.equal(box.total, 1);
  assert.equal(box.covered, 0);
});

test('une procédure standard est couverte uniquement lorsqu’elle est terminée', () => {
  assert.equal(isProcedureCovered({category:'box',status:'completed'}), true);
  assert.equal(isProcedureCovered({category:'box',status:'in_progress'}), false);
  assert.equal(isProcedureCovered({category:'box',status:'suspended'}), false);
  assert.equal(isProcedureCovered({category:'ebics',status:'completed',ebics_bank_status:'validated',ebics_is_active:true}), true);
  assert.equal(isProcedureCovered({category:'ebics',status:'completed',ebics_bank_status:'removed',ebics_is_active:false}), false);
});
