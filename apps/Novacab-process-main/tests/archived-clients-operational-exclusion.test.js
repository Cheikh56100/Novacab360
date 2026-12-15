import test from 'node:test';
import assert from 'node:assert/strict';
import { isOperationalNovacabClient, filterOperationalNovacabClients } from '../src/clientStatus.js';

test('archived dossier is excluded from operational client lists but remains in the archive source', () => {
  const active = { id: 'active', statutDossier: 'actif' };
  const archivedByMarker = { id: 'marker', archiveDossier: { archivedAt: '2026-12-03' }, statutDossier: 'actif' };
  const archivedByStatus = { id: 'status', statutDossier: 'Archivée' };
  const archivedLegacy = { id: 'legacy', isArchived: true };
  assert.equal(isOperationalNovacabClient(active), true);
  assert.equal(isOperationalNovacabClient(archivedByMarker), false);
  assert.equal(isOperationalNovacabClient(archivedByStatus), false);
  assert.equal(isOperationalNovacabClient(archivedLegacy), false);
  assert.deepEqual(filterOperationalNovacabClients([active, archivedByMarker, archivedByStatus, archivedLegacy]).map(c => c.id), ['active']);
});
