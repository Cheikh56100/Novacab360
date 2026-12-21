import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVatCollaboratorOptions, filterVatRowsByCollaborator } from './vatCollaboratorFilter.js';

const members = [
  { id: '1', nom: 'Élodie Martin', statut: 'actif' },
  { id: '2', nom: 'Amine Diallo', statut: 'actif' },
  { id: '3', nom: 'Ancien membre', statut: 'inactif' },
];
const rows = [
  { id: 'a', owner: '1', regime: 'CA3', legacy: { collab: 'Autre' } },
  { id: 'b', owner: '2', regime: 'CA12', legacy: {} },
  { id: 'c', owner: '', regime: 'CA3', legacy: { collab: 'elodie martin' } },
  { id: 'd', owner: '', regime: 'CA3', legacy: { collab: 'Inconnu' } },
  { id: 'e', owner: '3', regime: 'CA3', legacy: { collab: 'Élodie Martin' } },
];

test('filtre TVA collaborateur : tous', () => {
  assert.deepEqual(filterVatRowsByCollaborator(rows, 'all', members), rows);
});

test('filtre TVA collaborateur : un collaborateur par identifiant', () => {
  assert.deepEqual(filterVatRowsByCollaborator(rows, '1', members).map(row => row.id), ['a', 'c']);
});

test('filtre TVA collaborateur : non affecté, y compris identifiant inactif non reconnu', () => {
  assert.deepEqual(filterVatRowsByCollaborator(rows, 'unassigned', members).map(row => row.id), ['d', 'e']);
});

test('filtre TVA collaborateur : ancien dossier rapproché par nom sans identifiant', () => {
  assert.deepEqual(filterVatRowsByCollaborator([rows[2]], '1', members).map(row => row.id), ['c']);
});

test('filtre TVA collaborateur combiné avec le régime', () => {
  const byCollaborator = filterVatRowsByCollaborator(rows, '1', members);
  assert.deepEqual(byCollaborator.filter(row => row.regime === 'CA3').map(row => row.id), ['a', 'c']);
  assert.deepEqual(byCollaborator.filter(row => row.regime === 'CA12').map(row => row.id), []);
});

test('les options sont limitées aux membres actifs affectés à un dossier visible et triées en français', () => {
  assert.deepEqual(buildVatCollaboratorOptions(rows, members), [
    { id: '2', nom: 'Amine Diallo' },
    { id: '1', nom: 'Élodie Martin' },
  ]);
});
