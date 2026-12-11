import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeNovacabClientRow,
  normalizeNovacabTeamRow,
  normalizeClientProfile,
} from '../src/novacabClientMapping.js';

test('normalise le référentiel client commun et ses alias historiques', () => {
  const row = normalizeNovacabClientRow({
    id: 42, portefeuille_id: 7, raison_sociale: ' Société Exemple ', siren: '123456789',
    numero_dossier: 'D-12', account_number: '411001', statut_dossier: ' INACTIF ',
    collaborateur_id: 9, collab: 'Camille', expert_id: 10, expert: 'Alex',
    archive_dossier: { date: '2026-01-01', par: 'admin' },
    corbeille_dossier: null, ageAgoHistory: undefined,
  });
  assert.equal(row.id, '42');
  assert.equal(row.portefeuilleId, '7');
  assert.equal(row.nom, 'Société Exemple');
  assert.equal(row.dossierNumber, 'D-12');
  assert.equal(row.accountNumber, '411001');
  assert.equal(row.statutDossier, 'inactif');
  assert.equal(row.responsableId, '9');
  assert.equal(row.responsableName, 'Camille');
  assert.equal(row.expertId, '10');
  assert.deepEqual(row.archiveDossier, { date: '2026-01-01', par: 'admin' });
  assert.deepEqual(row.ageAgoHistory, {});
});

test('garde les champs spécifiques à Process derrière une option explicite', () => {
  const row = { id: 'c-1', nom: 'ACME', sync_version: '4', logiciel: 'Pennylane', sharepoint_url: ' https://example.test ' };
  const compta = normalizeNovacabClientRow(row);
  assert.equal('syncVersion' in compta, false);
  assert.equal('confirmationName' in compta, false);
  assert.equal('logiciel' in compta, false);
  const process = normalizeNovacabClientRow(row, { includeProcessFields: true });
  assert.equal(process.syncVersion, 4);
  assert.equal(process.confirmationName, 'ACME');
  assert.equal(process.logiciel, 'Pennylane');
  assert.equal(process.sharepointUrl, 'https://example.test');
});

test('normalise le collaborateur et le profil client de façon identique', () => {
  assert.deepEqual(normalizeNovacabTeamRow({ id: 3, auth_user_id: 'u1', nom: ' Alex ', roles: ['expert', null], portefeuille_id: 8 }), {
    id: '3', authUserId: 'u1', nom: 'Alex', email: '', role: '', roles: ['expert'], statut: '', portefeuilleId: '8', cabinetNom: '',
  });
  assert.deepEqual(normalizeClientProfile({ id: 1, raison_sociale: ' ACME ', siren: 123456789, forme: 'SAS', adresse_siege: 'Paris', dirigeant: 'A. Martin' }), {
    id: '1', nom: 'ACME', siren: '123456789', formeJuridique: 'SAS', adresse: 'Paris', representant: 'A. Martin',
  });
});
