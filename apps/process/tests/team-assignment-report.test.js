import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNovacabClientRow } from '../src/novacabMapping.js';
import { buildCoverageReport } from '../src/procedures/coverageMetrics.js';
import { buildComprehensiveReport } from '../src/procedures/comprehensiveReport.js';

test('le bridge conserve responsable_id au format snake_case et camelCase', () => {
  assert.equal(normalizeNovacabClientRow({ id: 'c1', responsable_id: 'team-1' }).responsableId, 'team-1');
  assert.equal(normalizeNovacabClientRow({ id: 'c2', responsable_id_camel: 'team-2' }).responsableId, 'team-2');
  assert.equal(normalizeNovacabClientRow({ id: 'c3', responsableId: 'team-3' }).responsableId, 'team-3');
  assert.equal(normalizeNovacabClientRow({ id: 'c4', collaborateur_id: 'team-4', collab: 'Alice' }).responsableId, 'team-4');
});

test('un collaborateur sans auth_user_id conserve ses dossiers dans la couverture', () => {
  const result = buildCoverageReport({
    clients: [
      { id: 'c1', statutDossier: 'actif', responsableId: 'team-legacy' },
      { id: 'c2', statutDossier: 'actif', responsableId: 'team-legacy' },
    ],
    collaborators: [{ team_member_id: 'team-legacy', user_id: null, display_name: 'Collaborateur historique' }],
  });
  assert.equal(result.collaborators.length, 1);
  assert.equal(result.collaborators[0].id, 'team:team-legacy');
  assert.equal(result.collaborators[0].name, 'Collaborateur historique');
  assert.equal(result.collaborators[0].activeClients, 2);
});

test('la couverture retrouve le collaborateur par le libellé collab si l’identifiant manque', () => {
  const result = buildCoverageReport({
    clients: [{ id: 'c1', statutDossier: 'actif', responsableName: 'Alice Martin' }],
    collaborators: [{ team_member_id: 'team-a', user_id: 'auth-a', display_name: 'Alice Martin' }],
  });
  assert.equal(result.collaborators.find(person => person.id === 'auth-a').activeClients, 1);
});

test('le rapport complet rattache les dossiers au team.id même sans compte Auth', () => {
  const result = buildComprehensiveReport({
    clients: [
      { id: 'c1', nom: 'Dossier A', statutDossier: 'actif', responsableId: 'team-legacy' },
      { id: 'c2', nom: 'Dossier B', statutDossier: 'actif', responsableId: 'team-legacy' },
      { id: 'c3', nom: 'Dossier C', statutDossier: 'actif', responsableId: 'team-current' },
    ],
    collaborators: [
      { team_member_id: 'team-legacy', user_id: null, display_name: 'Collaborateur historique' },
      { team_member_id: 'team-current', user_id: 'auth-current', display_name: 'Collaborateur actif' },
    ],
    selectedCollaborator: 'team:team-legacy',
    modules: {},
  });
  assert.equal(result.selectedCollaborator.id, 'team:team-legacy');
  assert.equal(result.selectedCollaborator.dossierCount, 2);
  assert.deepEqual(result.dossierRows.map(row => row.id).sort(), ['c1', 'c2']);
  assert.equal(result.dossierRows.every(row => row.collaborator === 'Collaborateur historique'), true);
});


test('le rapport reconnaît le collaborateur Novacab via collaborateur_id ou le nom collab', () => {
  const result = buildComprehensiveReport({
    clients: [
      { id: 'c1', nom: 'Dossier ID', statutDossier: 'actif', responsableId: 'team-a' },
      { id: 'c2', nom: 'Dossier nom', statutDossier: 'actif', responsableName: '  Alice   Martin ' },
    ],
    collaborators: [{ team_member_id: 'team-a', user_id: 'auth-a', display_name: 'Alice Martin' }],
  });
  const alice = result.collaborators.find(person => person.id === 'auth-a');
  assert.equal(alice.dossierCount, 2);
  assert.ok(result.dossierRows.every(row => row.collaborator === 'Alice Martin'));
  assert.equal(result.unassigned, undefined);
});


test('le rapport répartit les dossiers selon les quatre rôles retenus et ignore le directeur de mission', () => {
  const result = buildComprehensiveReport({
    clients: [
      { id: 'c1', nom: 'Dossier 1', statutDossier: 'actif', chefMissionId: 'team-cheikh', chefMissionName: 'Cheikh DIARRA', responsableId: 'team-soli', responsableName: 'Soli Alassani' },
      { id: 'c2', nom: 'Dossier 2', statutDossier: 'actif', chefMissionId: 'team-cheikh', chefMissionName: 'Cheikh DIARRA', responsableId: 'team-soli', responsableName: 'Soli Alassani' },
      { id: 'c3', nom: 'Dossier 3', statutDossier: 'actif', chefMissionId: 'team-annie', chefMissionName: 'Annie', expertId: 'team-nisrinne', expertName: 'Nisrinne', directeurMissionId: 'team-annie', directeurMissionName: 'Annie' },
    ],
    collaborators: [
      { team_member_id: 'team-cheikh', user_id: 'auth-cheikh', display_name: 'Cheikh DIARRA' },
      { team_member_id: 'team-soli', user_id: 'auth-soli', display_name: 'Soli Alassani' },
      { team_member_id: 'team-annie', user_id: 'auth-annie', display_name: 'Annie' },
      { team_member_id: 'team-nisrinne', user_id: 'auth-nisrinne', display_name: 'Nisrinne' },
    ],
  });
  const byId = Object.fromEntries(result.allCollaborators.map(person => [person.id, person]));
  assert.equal(byId['auth-cheikh'].dossierCount, 2);
  assert.equal(byId['auth-cheikh'].roleCounts.find(role => role.role === 'chef_mission').count, 2);
  assert.equal(byId['auth-soli'].dossierCount, 2);
  assert.equal(byId['auth-soli'].roleCounts.find(role => role.role === 'collaborateur').count, 2);
  assert.equal(byId['auth-annie'].dossierCount, 1);
  assert.equal(byId['auth-annie'].roleCounts.some(role => role.role === 'directeur_mission'), false);
  assert.equal(byId['auth-nisrinne'].roleCounts.find(role => role.role === 'expert').count, 1);
  assert.equal(result.activeClients, 3);
  assert.equal(result.dossierRows.length, 3);
});
