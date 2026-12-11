import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('AGE / AGO applique le périmètre commun des dossiers et exclut les lignes hors périmètre', async () => {
  const source = await readFile(new URL('../src/ageAgo/AgeAgoPage.jsx', import.meta.url), 'utf8');
  assert.match(source, /filterNovacabClientsForMember\(workspace\?\.clients\|\|\[\],member,'direction'\)/);
  assert.match(source, /if\(!client\)return/);
});

test('le périmètre AGE / AGO conserve la règle commune : dossier affecté pour un collaborateur, portefeuille pour un admin', async () => {
  const { filterDossiersForMember } = await import('../../../packages/permissions/src/dossierAccess.js');
  const dossiers = [
    { id: 'd1', portefeuille_id: 'p1', collaborateur_id: '7' },
    { id: 'd2', portefeuille_id: 'p1', collaborateur_id: '8' },
    { id: 'd3', portefeuille_id: 'p2', collaborateur_id: '7' },
  ];
  assert.deepEqual(filterDossiersForMember(dossiers, { id: '7', portefeuille_id: 'p1', role: 'collaborateur', statut: 'actif' }).map(row => row.id), ['d1']);
  assert.deepEqual(filterDossiersForMember(dossiers, { id: '9', portefeuille_id: 'p1', role: 'admin', statut: 'actif' }).map(row => row.id), ['d1', 'd2']);
});
