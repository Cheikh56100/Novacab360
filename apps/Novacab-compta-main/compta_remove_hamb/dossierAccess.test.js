import test from 'node:test';
import assert from 'node:assert/strict';
import { filterClientRowsForMember, hasFullDossierAccess, isMarked } from './dossierAccess.js';

test('les rôles de direction disposent du portefeuille complet', () => {
  assert.equal(hasFullDossierAccess({ role: 'Directeur de mission' }), true);
  assert.equal(hasFullDossierAccess({ roles: ['expert-comptable'] }), false);
  assert.equal(hasFullDossierAccess({ roles: ['ADMIN'] }), true);
});

test('le collaborateur ne voit que les dossiers qui lui sont affectés et hors corbeille', () => {
  const rows = [
    { id: '1', collaborateur_id: '7' },
    { id: '2', chefMission_id: '8' },
    { id: '3', collab: 'Camille Martin' },
    { id: '4', collaborateur_id: '7', corbeille_dossier: { date: '2026-01-01' } },
  ];
  const visible = filterClientRowsForMember(rows, { id: '7', nom: 'Camille Martin', role: 'Collaborateur', statut: 'actif' });
  assert.deepEqual(visible.map(row => row.id), ['1', '3']);
});

test('un compte inactif ne voit aucun dossier', () => {
  assert.deepEqual(filterClientRowsForMember([{ id: '1' }], { id: '7', statut: 'inactif' }), []);
});

test('les marqueurs de corbeille historiques sont interprétés', () => {
  assert.equal(isMarked(false), false);
  assert.equal(isMarked('non'), false);
  assert.equal(isMarked('oui'), true);
  assert.equal(isMarked({ par: '7' }), true);
});

test('une ancienne affectation directeurMission ne donne pas un accès individuel au dossier', () => {
  const rows = [{ id: 'legacy-director', directeurMission_id: '7', directeurMission: 'Camille Martin' }];
  assert.deepEqual(filterClientRowsForMember(rows, { id: '7', nom: 'Camille Martin', role: 'Collaborateur', statut: 'actif' }), []);
});

test('le rôle Directeur de mission garde l’accès à tout le portefeuille', () => {
  const rows = [{ id: '1', collaborateur_id: 'autre' }, { id: '2' }];
  assert.deepEqual(filterClientRowsForMember(rows, { id: '7', role: 'Directeur de mission', statut: 'actif' }).map(row => row.id), ['1', '2']);
});
