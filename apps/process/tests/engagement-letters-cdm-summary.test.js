import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeEngagementLettersByCdm } from '../src/administration/adminHub.js';

const letter = (id, clientId, state = {}) => ({ id, clientId, sent: false, clientSigned: false, expertSigned: false, ...state });

test('synthèse consolidée des lettres de mission par chef de mission et par état', () => {
  const clients = [
    { id: 'c1', nom: 'Alpha', chefMissionName: 'Annie' },
    { id: 'c2', nom: 'Beta', chefMissionName: 'Annie' },
    { id: 'c3', nom: 'Gamma', chefMissionName: 'Adil' },
  ];
  const letters = [
    letter('1', 'c1', { sent: true, clientSigned: true, expertSigned: true }),
    letter('2', 'c1', { sent: true, expertSigned: true }),
    letter('3', 'c2', { sent: true }),
    letter('4', 'c3'),
    letter('5', 'hors-perimetre'),
    letter('6', null),
  ];
  assert.deepEqual(summarizeEngagementLettersByCdm({ clients, letters }), [
    { cdm: 'Adil', total: 1, notSpecified: 0, toSend: 1, awaitingBoth: 0, awaitingClient: 0, awaitingExpert: 0, complete: 0 },
    { cdm: 'Annie', total: 3, notSpecified: 0, toSend: 0, awaitingBoth: 1, awaitingClient: 1, awaitingExpert: 0, complete: 1 },
    { cdm: 'Non attribué', total: 1, notSpecified: 0, toSend: 1, awaitingBoth: 0, awaitingClient: 0, awaitingExpert: 0, complete: 0 },
  ]);
});

test('la synthèse des lettres par chef de mission est intégrée au cadre Lettres de mission', async () => {
  const fs = await import('node:fs');
  const page = fs.readFileSync(new URL('../src/administration/AdministrationHubPage.jsx', import.meta.url), 'utf8');
  assert.match(page, /<EngagementLettersCdmSummary clients=\{clients\} letters=\{letters\} \/>/);
  assert.match(page, /Répartition des lettres de mission par chef de mission et statut/);
});

test('reprise du modèle Excel Novacab : colonnes explicites, dates et statut des deux signatures', async () => {
  const { planLetterImport } = await import('../src/administration/adminHub.js');
  const clients = [{ id: 'c1', nom: 'Société Alpha', accountNumber: 'C-001', siren: '123456789' }];
  const rows = [{
    'Société / Client': 'Société Alpha', 'Compte client': 'C-001', 'Type de lettre': 'Comptabilité',
    "Date d'envoi": '12/10/2026', 'Lettre envoyée ?': 'Oui',
    'Date signature client': '14/10/2026', 'Signée par le client ?': 'Oui',
    'Date signature expert': '15/10/2026', 'Signée par l\'expert ?': 'Oui',
    'Objet / Précision': '', Commentaire: 'Reprise test',
  }];
  const plan = planLetterImport({ rows, clients, letters: [], type: 'comptabilite' });
  assert.equal(plan.create.length, 1);
  assert.equal(plan.create[0].sent, true);
  assert.equal(plan.create[0].clientSigned, true);
  assert.equal(plan.create[0].expertSigned, true);
  assert.equal(plan.create[0].sentAt, '2026-10-12');
  assert.equal(plan.create[0].clientSignedAt, '2026-10-14');
  assert.equal(plan.create[0].expertSignedAt, '2026-10-15');
});

test('reprise du modèle Excel : une ligne d’un autre type est ignorée dans le cadre courant', async () => {
  const { planLetterImport } = await import('../src/administration/adminHub.js');
  const clients = [{ id: 'c1', nom: 'Société Alpha' }];
  const rows = [{ 'Société / Client': 'Société Alpha', 'Type de lettre': 'Juridique', 'Lettre envoyée ?': 'Oui' }];
  const plan = planLetterImport({ rows, clients, letters: [], type: 'comptabilite' });
  assert.equal(plan.create.length, 0);
  assert.equal(plan.unmatched.length, 0);
});
