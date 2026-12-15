import test from 'node:test';
import assert from 'node:assert/strict';
import { isActiveNovacabClient, isArchivedNovacabClient, isTrashedNovacabClient, isInactiveNovacabClient, isExcludedFromCabinetBudget, novacabClientStatusLabel } from '../src/clientStatus.js';
import { normalizeNovacabClientRow } from '../src/novacabMapping.js';

test('les dossiers actifs et sans statut restent dans le portefeuille actif s’ils ne sont pas archivés', () => {
  assert.equal(isActiveNovacabClient({statutDossier:'actif', archiveDossier:null}), true);
  assert.equal(isActiveNovacabClient({statutDossier:''}), true);
  assert.equal(isActiveNovacabClient({}), true);
});

test('les statuts inactif et transfert restent distincts de l’archivage réel', () => {
  for (const status of ['inactif','transfert','cloture','fermé']) {
    const client = {statutDossier:status, archiveDossier:null};
    assert.equal(isActiveNovacabClient(client), false, status);
    assert.equal(isArchivedNovacabClient(client), false, status);
  }
});

test('archiveDossier Novacab détermine seul l’archivage administratif', () => {
  for (const marker of [{date:'2026-11-13T10:00:00.000Z',par:'team-1'}, true, '2026-11-13']) {
    assert.equal(isArchivedNovacabClient({statutDossier:'actif',archiveDossier:marker}), true);
    assert.equal(isActiveNovacabClient({statutDossier:'actif',archiveDossier:marker}), false);
  }
  for (const marker of [null, undefined, false, '']) {
    assert.equal(isArchivedNovacabClient({statutDossier:'actif',archiveDossier:marker}), false);
    assert.equal(isActiveNovacabClient({statutDossier:'actif',archiveDossier:marker}), true);
  }
  assert.equal(isArchivedNovacabClient({statutDossier:'actif',archiveDossier:{}}), false);
});

test('le mapping conserve l’objet archiveDossier et ne le confond pas avec statutDossier', () => {
  const archive = {date:'2026-11-13T10:00:00.000Z',par:'team-1'};
  const archived = normalizeNovacabClientRow({id:'c1',statut_dossier:'actif',archive_dossier:archive});
  assert.deepEqual(archived.archiveDossier, archive);
  assert.equal(archived.statutDossier, 'actif');
  const nonArchived = normalizeNovacabClientRow({id:'c2',statut_dossier:'inactif',archive_dossier:null});
  assert.equal(nonArchived.archiveDossier, null);
  assert.equal(nonArchived.statutDossier, 'inactif');
});

test('les statuts Novacab sont présentés avec des libellés compréhensibles', () => {
  assert.equal(novacabClientStatusLabel('actif'), 'Actif');
  assert.equal(novacabClientStatusLabel('transfert'), 'Transféré');
  assert.equal(novacabClientStatusLabel('inactif'), 'Inactif');
});

test('le répertoire expose des vues séparées pour actifs, statuts inactifs, archives et tous', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.match(source, /Dossiers actifs/);
  assert.match(source, /Dossiers inactifs/);
  assert.match(source, /Dossiers transférés/);
  assert.match(source, /Dossiers archivés/);
  assert.match(source, /Tous les dossiers/);
  assert.match(source, /isArchivedNovacabClient\(client\)/);
  assert.match(source, /données sources ne sont pas modifiées/);
});

test('le bridge demande le champ JSON archiveDossier sans élargir la lecture des tables partagées', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../src/novacabBridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /archive_dossier:data->archiveDossier/);
  assert.match(bridge, /from\('clients'\)/);
  assert.doesNotMatch(bridge, /\.insert\(|\.update\(|\.delete\(/);
});


test('un dossier dans la corbeille Novacab est reconnu et exclu, sans confondre archivage et statut', () => {
  const marker = {date:'2026-11-19T10:00:00.000Z',par:'team-1'};
  const trashed = normalizeNovacabClientRow({id:'btp-1',statut_dossier:'actif',archive_dossier:null,corbeille_dossier:marker});
  assert.deepEqual(trashed.corbeilleDossier, marker);
  assert.equal(isTrashedNovacabClient(trashed), true);
  assert.equal(isArchivedNovacabClient(trashed), false);
  assert.equal(isActiveNovacabClient(trashed), true);
  for (const value of [null, undefined, false, '']) {
    assert.equal(isTrashedNovacabClient({corbeilleDossier:value}), false);
  }
  assert.equal(isTrashedNovacabClient({corbeilleDossier:{}}), false);
});

test('le bridge lit corbeilleDossier et filtre les dossiers placés dans la corbeille', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../src/novacabBridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /corbeille_dossier:data->corbeilleDossier/);
  assert.match(bridge, /clients\.filter\(client => isTrashedNovacabClient\(client\)\)/);
  assert.match(bridge, /clientsInNovacabTrash/);
});


test('les dossiers inactifs, transférés ou archivés sont exclus du budget sans être supprimés', () => {
  for (const status of ['inactif', 'inactive']) {
    const client = { statutDossier: status, archiveDossier: null };
    assert.equal(isInactiveNovacabClient(client), true, status);
    assert.equal(isExcludedFromCabinetBudget(client), true, status);
  }
  for (const status of ['transféré', 'transfere', 'transfert', 'archivé', 'archive', 'archived']) {
    assert.equal(isExcludedFromCabinetBudget({ statutDossier: status, archiveDossier: null }), true, status);
  }
  assert.equal(isExcludedFromCabinetBudget({ statutDossier: 'actif', archiveDossier: null }), false);
  assert.equal(isExcludedFromCabinetBudget({ statutDossier: 'actif', archiveDossier: { date: '2026-11-20' } }), true);
  assert.equal(isInactiveNovacabClient({ statutDossier: 'actif' }), false);
});

test('la fiche client signale les archives et précise que Process ne restaure pas le marqueur source', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
  assert.match(source, /isArchivedNovacabClient\(client\)/);
  assert.match(source, /Dossier archivé dans Novacab/);
  assert.match(source, /La restauration administrative doit être réalisée depuis l’application Novacab source/);
  assert.match(source, /ne modifie pas le marqueur d’archivage/);
});
