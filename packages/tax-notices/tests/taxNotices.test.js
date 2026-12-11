import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTaxNoticeExport, summarizeTaxNotices, matchTaxNoticeClients, fingerprintTaxNoticeExport } from '../src/index.js';

const sample = { schema: 'suivi-avis/1', annee: '2026', dossiers: [
  { siren: '123456789', nom: 'SARL TEST', avis: [{ taxe: 'CFE', montant: 1200, etatPaiement: 'impaye' }], creances: [{ solde: 300 }], actions: [{ urgence: 8 }], amr: [{ montant: 25 }] }
] };

test('parse le format Suivi Avis et normalise les montants', () => {
  const parsed = parseTaxNoticeExport(JSON.stringify(sample));
  assert.equal(parsed.dossiers[0].avis[0].montant, 1200);
  assert.equal(parsed.dossiers[0].siren, '123456789');
});

test('refuse les formats inconnus et les SIREN invalides', () => {
  assert.throws(() => parseTaxNoticeExport({ schema: 'autre', dossiers: [] }), /non prise en charge/);
  assert.throws(() => parseTaxNoticeExport({ schema: 'suivi-avis/1', dossiers: [{ siren: '123' }] }), /SIREN invalide/);
});

test('refuse les dossiers dupliqués', () => {
  assert.throws(() => parseTaxNoticeExport({ schema: 'suivi-avis/1', dossiers: [{ siren: '123456789' }, { siren: '123456789' }] }), /plusieurs fois/);
});

test('calcule les indicateurs sans inventer de données', () => {
  const result = summarizeTaxNotices(parseTaxNoticeExport(sample));
  assert.deepEqual(result, { dossiers: 1, avis: 1, actionsOuvertes: 1, actionsUrgentes: 1, montantCreances: 300, montantAmr: 25, avisImpayes: 1 });
});

test('rapproche les dossiers uniquement par SIREN', () => {
  const [row] = matchTaxNoticeClients(parseTaxNoticeExport(sample).dossiers, [{ id: 'client-1', siren: '123456789' }]);
  assert.equal(row.client.id, 'client-1');
  assert.equal(row.matchStatus, 'matched');
});

test('calcule une empreinte SHA-256 stable pour un même export', async () => {
  const first = await fingerprintTaxNoticeExport(JSON.stringify(sample));
  const second = await fingerprintTaxNoticeExport(JSON.stringify(sample));
  assert.equal(first, second);
  assert.match(first, /^[0-9a-f]{64}$/);
});

test('ne rapproche pas automatiquement un SIREN présent sur plusieurs dossiers', () => {
  const [row] = matchTaxNoticeClients(parseTaxNoticeExport(sample).dossiers, [
    { id: 'client-1', siren: '123456789' },
    { id: 'client-2', siren: '123456789' },
  ]);
  assert.equal(row.client, null);
  assert.equal(row.matchStatus, 'unmatched');
});

test('privilégie l’identifiant de dossier enregistré côté serveur', () => {
  const [row] = matchTaxNoticeClients([{ siren: '123456789', novacabClientId: 'client-2' }], [
    { id: 'client-1', siren: '123456789' },
    { id: 'client-2', siren: '123456789' },
  ]);
  assert.equal(row.client.id, 'client-2');
});

test('compare deux imports et détecte nouveaux, modifiés et disparus sans modifier les instantanés', async () => {
  const { compareTaxNoticeSnapshots } = await import('../src/index.js');
  const before = [
    { siren: '123456789', nom: 'SARL TEST', avis: [
      { taxe: 'CFE', annee: '2025', reference: 'A1', montant: 100, etatPaiement: 'impaye' },
      { taxe: 'TF', annee: '2025', reference: 'B2', montant: 200 },
    ] },
    { siren: '987654321', nom: 'ANCIEN DOSSIER', avis: [] },
  ];
  const after = [
    { siren: '123456789', nom: 'SARL TEST', avis: [
      { taxe: 'CFE', annee: '2025', reference: 'A1', montant: 125, etatPaiement: 'paye' },
      { taxe: 'CFE', annee: '2026', reference: 'C3', montant: 300 },
    ] },
    { siren: '111111111', nom: 'NOUVEAU DOSSIER', avis: [] },
  ];
  const result = compareTaxNoticeSnapshots(before, after);
  assert.deepEqual(result.counts, { newDossiers: 1, disappearedDossiers: 1, newAvis: 1, modifiedAvis: 1, disappearedAvis: 1, unchangedAvis: 0 });
  assert.deepEqual(result.modifiedAvis[0].fields, ['montant', 'etatPaiement']);
  assert.equal(before[0].avis[0].montant, 100);
});

test('comparison vide ne signale pas de changement', async () => {
  const { compareTaxNoticeSnapshots } = await import('../src/index.js');
  const result = compareTaxNoticeSnapshots([], []);
  assert.equal(result.counts.newAvis, 0);
  assert.equal(result.counts.disappearedAvis, 0);
});
