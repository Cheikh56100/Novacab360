import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDistribution, roleLabel } from '../src/portfolioDistribution.js';

const team = [
  { id: 'u1', nom: 'Cheikh DIARRA', role: 'chef_mission' },
  { id: 'u2', nom: 'AGBLEY OUKOUE EMILIE', role: 'collaborateur' },
  { id: 'u3', nom: 'Soli Alassani', roles: ['collaborateur'] },
];
test('dossier partagé : compté une fois dans le périmètre, une fois par responsable', () => {
  const scope = [
    { id: 'c1', chefMission_id: 'u1', collaborateur_id: 'u2' },
    { id: 'c2', chefMission_id: 'u1', collaborateur_id: 'u3' },
    { id: 'c3', chefMission_id: 'u1', collab: 'Soli Alassani' },       // résolution par nom
    { id: 'c4', chefMission_id: 'u1', collaborateur_id: 'u1' },        // même personne CDM + collab : 1 seul
  ];
  const d = computeDistribution(scope, team);
  assert.equal(d.total, 4);
  const cdm = d.rows.find(r => r.nom === 'Cheikh DIARRA');
  assert.deepEqual([cdm.count, cdm.part, cdm.fonction], [4, 100, 'Chef de mission']);
  assert.equal(d.rows.find(r => r.nom === 'Soli Alassani').count, 2);
  assert.equal(d.rows.find(r => r.nom.startsWith('AGBLEY')).part, 25);
  assert.equal(d.rows[0].nom, 'Cheikh DIARRA');
  assert.equal(d.unassigned, 0);
});
test('dossier sans responsable et responsable hors équipe', () => {
  const d = computeDistribution([{ id: 'a' }, { id: 'b', collab: 'Externe Z' }], team);
  assert.equal(d.unassigned, 1);
  assert.equal(d.rows[0].nom, 'Externe Z');
  assert.equal(roleLabel({ roles: ['directeur_mission'] }), 'Directeur de mission');
});

test('l’expert n’apparaît pas dans la répartition', () => {
  const d = computeDistribution([{ id: 'x', expert_id: 'u9', expert: 'Expert Z', collaborateur_id: 'u2' }], team);
  assert.deepEqual(d.rows.map(r => r.nom), ['AGBLEY OUKOUE EMILIE']);
});

test('une ancienne affectation directeurMission ne crée plus une affectation individuelle', () => {
  const d = computeDistribution([{ id: 'legacy', directeurMission_id: 'u1', directeurMission: 'Cheikh DIARRA' }], team);
  assert.equal(d.unassigned, 1);
  assert.deepEqual(d.rows, []);
});
