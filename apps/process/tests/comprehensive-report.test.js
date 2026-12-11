import test from 'node:test';
import assert from 'node:assert/strict';
import { buildComprehensiveReport } from '../src/procedures/comprehensiveReport.js';

const clients = [
  { id: 'c1', nom: 'Alpha', siren: '111111111', statutDossier: 'actif', responsableId: 't1' },
  { id: 'c2', nom: 'Beta', siren: '222222222', statutDossier: 'actif', responsableId: 't1' },
  { id: 'c3', nom: 'Gamma', siren: '333333333', statutDossier: 'transfert', responsableId: 't2' },
];
const collaborators = [
  { team_member_id: 't1', user_id: 'u1', display_name: 'Alice' },
  { team_member_id: 't2', user_id: 'u2', display_name: 'Bob' },
];

test('le rapport complet compte les dossiers actifs une seule fois, jamais les banques', () => {
  const report = buildComprehensiveReport({
    clients, collaborators,
    procedures: [
      { client_id: 'c1', category: 'ebics', status: 'completed', ebics_is_active: true, ebics_bank_status: 'validated', ebics_bank_name: 'BNP' },
      { client_id: 'c1', category: 'ebics', status: 'completed', ebics_is_active: true, ebics_bank_status: 'validated', ebics_bank_name: 'LCL' },
      { client_id: 'c2', category: 'ebics', status: 'in_progress', ebics_is_active: true, ebics_bank_status: 'in_progress', ebics_bank_name: 'SG' },
    ],
  });
  const ebics = report.moduleStats.find(row => row.key === 'ebics');
  assert.equal(report.activeClients, 2);
  assert.equal(ebics.total, 2);
  assert.equal(ebics.done, 1);
  assert.equal(report.ebicsBanks.length, 3);
  assert.equal(report.collaborators.find(person => person.id === 'u1').modules.find(row => row.key === 'ebics').done, 1);
});

test('le rapport rapproche LCB-FT, lettres signées et maintien sur le dossier Novacab', () => {
  const report = buildComprehensiveReport({
    clients, collaborators,
    modules: {
      lcbftCases: [{ id: 'case1', client_id: 'c1', status: 'validated', risk_level: 'low' }],
      questionnaires: [{ id: 'q1', case_id: 'case1', status: 'validated' }],
      diligences: [{ id: 'd1', client_id: 'c1', case_id: 'case1', status: 'completed' }],
      letters: [{ id: 'l1', client_id: 'c1', status: 'signed', updated_at: '2026-11-01' }],
      maintenance: [{ id: 'm1', client_id: 'c1', decision: 'maintain', updated_at: '2026-11-02' }],
    },
  });
  const person = report.collaborators.find(row => row.id === 'u1');
  assert.equal(person.modules.find(row => row.key === 'lcbft').done, 1);
  assert.equal(person.modules.find(row => row.key === 'lettres_mission').done, 1);
  assert.equal(person.modules.find(row => row.key === 'maintien').done, 1);
});

test('les dossiers transférés sont exclus des ratios et apparaissent hors périmètre', () => {
  const report = buildComprehensiveReport({ clients, collaborators });
  assert.equal(report.scopedDossierCount, 2);
  assert.equal(report.excludedClients.length, 1);
  assert.equal(report.excludedClients[0].status, 'transfert');
});

test('un rapport individuel isole les dossiers du collaborateur sélectionné', () => {
  const report = buildComprehensiveReport({ clients, collaborators, selectedCollaborator: 'u1' });
  assert.equal(report.scopedDossierCount, 2);
  assert.equal(report.collaborators.length, 1);
  assert.equal(report.collaborators[0].name, 'Alice');
  assert.ok(report.dossierRows.every(row => row.ownerId === 'u1'));
});

test('le rapport expose des répartitions de statuts pour les modules raccordés', () => {
  const report = buildComprehensiveReport({
    clients, collaborators,
    modules: {
      lcbftCases: [{ id: 'case1', client_id: 'c1', status: 'to_review', risk_level: 'high' }],
      questionnaires: [{ id: 'q1', case_id: 'case1', status: 'pending_validation' }],
      diligences: [{ id: 'd1', case_id: 'case1', client_id: 'c1', status: 'in_progress' }],
    },
  });
  assert.deepEqual(report.moduleBreakdowns.lcbftStatus, [{ name: 'to_review', count: 1 }]);
  assert.deepEqual(report.moduleBreakdowns.lcbftRisk, [{ name: 'high', count: 1 }]);
  assert.deepEqual(report.moduleBreakdowns.questionnaireStatus, [{ name: 'pending_validation', count: 1 }]);
});

test('le rapport individuel ne révèle pas les dossiers hors périmètre d’un autre collaborateur', () => {
  const scopedClients = [
    ...clients,
    { id: 'c4', nom: 'Delta', siren: '444444444', statutDossier: 'inactif', responsableId: 't2' },
  ];
  const report = buildComprehensiveReport({ clients: scopedClients, collaborators, selectedCollaborator: 'u1' });
  assert.deepEqual(report.excludedClients, []);
  assert.equal(report.statusCounts.inactive, 0);
  assert.equal(report.statusCounts.transfer, 0);
});


test('les SCI restent visibles en AGE / AGO comme non concernées, hors des ratios à traiter', () => {
  const report = buildComprehensiveReport({
    clients: [{ id: 'sci1', nom: 'SCI Alpha', formeJuridique: 'SCI', statutDossier: 'actif', responsableId: 't1' }],
    collaborators,
    modules: { agoRecords: [{ id: 'ago1', client_id: 'sci1', exercise_year: 2025, legal_form: 'SCI', record: { agoStatut: 'non_concerne' } }] },
  });
  const ago = report.moduleStats.find(row => row.key === 'age_ago');
  assert.equal(ago.total, 0);
  assert.equal(ago.notConcerned, 1);
  assert.equal(report.dossierRows[0].ageAgo[0].status, 'not_applicable');
});

test('les affectations historiques enregistrées avec un UUID utilisateur sont résolues', () => {
  const report = buildComprehensiveReport({
    clients: [{
      id: 'legacy-1', nom: 'Dossier historique', statutDossier: 'actif',
      expertId: 'u1', chefMissionId: 't2', responsableId: 'u2',
      collaborateurAssistantId: 't1',
    }],
    collaborators,
  });
  const assignments = report.dossierRows[0].assignments;
  assert.deepEqual(assignments.map(item => item.name), ['Alice', 'Bob', 'Bob', 'Alice']);
  assert.deepEqual(assignments.map(item => item.personId), ['u1', 'u2', 'u2', 'u1']);
});
