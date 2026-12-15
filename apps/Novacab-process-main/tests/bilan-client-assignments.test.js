import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveBilanAssignmentsFromClient } from '../src/bilans/clientAssignments.js';

test('le suivi des bilans reprend les responsables depuis la fiche client', () => {
  assert.deepEqual(resolveBilanAssignmentsFromClient({
    expertName: 'Expert Cabinet', chefMissionName: 'Chef de mission', responsableName: 'Collaborateur principal'
  }), {
    expert_name: 'Expert Cabinet', cdm: 'Chef de mission', collaborator_name: 'Collaborateur principal'
  });
});

test('le collaborateur assistant sert de repli si aucun collaborateur principal n’est renseigné', () => {
  assert.deepEqual(resolveBilanAssignmentsFromClient({
    expert: 'Expert', chefMission: 'CDM', collaborateurAssistantName: 'Assistant'
  }), { expert_name: 'Expert', cdm: 'CDM', collaborator_name: 'Assistant' });
});

test('les champs vides ou valeurs invalides ne réutilisent pas les anciens noms du suivi', () => {
  assert.deepEqual(resolveBilanAssignmentsFromClient({
    expertName: '0', chefMissionName: null, responsableName: ''
  }), { expert_name: '', cdm: '', collaborator_name: '' });
});


test('les responsables sont affichés en lecture seule et ne sont pas saisis dans le suivi', () => {
  const page = fs.readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');
  assert.match(page, /repris automatiquement de la fiche client Novacab/);
  assert.doesNotMatch(page, /onChange=\{e=>setBaseField\('(expert_name|cdm|collaborator_name)'/);
  assert.match(page, /delete basePatch\.expert_name;delete basePatch\.cdm;delete basePatch\.collaborator_name/);
});
