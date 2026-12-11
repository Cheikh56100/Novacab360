import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyClientDirectory, countClientDirectory, filterClientDirectory } from '../src/clients/clientDirectory.js';

const clients = [
  { id: 1, statutDossier: 'actif' },
  { id: 2, statutDossier: 'Inactif' },
  { id: 3, statutDossier: 'Transféré' },
  { id: 4, statutDossier: 'fermé' },
  { id: 5, statutDossier: 'actif', archiveDossier: '2026-01-01' },
];

test('classe les statuts client sans dépendre des accents ou de la casse', () => {
  assert.deepEqual(clients.map(classifyClientDirectory), ['active', 'inactive', 'transferred', 'other', 'archived']);
});

test('compte chaque dossier dans une seule catégorie', () => {
  assert.deepEqual(countClientDirectory(clients), { all: 5, active: 1, inactive: 1, transferred: 1, archived: 1, other: 1 });
});

test('filtre les archives et les dossiers personnalisés sans les mélanger', () => {
  assert.deepEqual(filterClientDirectory(clients, 'archived').map(c => c.id), [5]);
  assert.deepEqual(filterClientDirectory(clients, 'custom', new Set(['2', '4'])).map(c => c.id), [2, 4]);
});
