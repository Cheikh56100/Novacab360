import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAgoBackup } from '../src/index.js';

test('importe les résultats Infogreffe comme éléments de preuve par exercice', () => {
  const result = parseAgoBackup({ clients: [{ siren: '123456789', name: 'Société A', lastResult: { checkedAt: '2026-12-10T10:00:00Z', infogreffe: { depositStatus: 'Déposé', url: 'https://www.infogreffe.fr/', exercises: [{ year: 2025, status: 'Déposé', lines: ['Comptes annuels'] }, { year: 2024, status: 'Non déposé' }, { year: 'x', status: 'Déposé' }] } } }] });
  assert.equal(result.schema, 'suivi-ago/1');
  assert.equal(result.clients[0].exercises.length, 2);
  assert.equal(result.clients[0].exercises[0].detectedStatus, 'Déposé');
  assert.equal(result.clients[0].exercises[1].detectedStatus, 'Non déposé');
});

test('refuse les SIREN invalides et les doublons', () => {
  assert.throws(() => parseAgoBackup({ clients: [{ siren: '123' }] }), /SIREN invalide/);
  assert.throws(() => parseAgoBackup({ clients: [{ siren: '123456789' }, { siren: '123456789' }] }), /plusieurs fois/);
});

test('ne transforme jamais un statut ambigu en preuve de dépôt', () => {
  const result = parseAgoBackup(JSON.stringify({ clients: [{ siren: '123456789', lastResult: { infogreffe: { exercises: [{ year: 2025, status: 'Autre statut' }] } } }] }));
  assert.equal(result.clients[0].exercises[0].detectedStatus, 'À vérifier');
});

test('ajoute une preuve externe sans modifier le statut opérationnel ni la validation quatre yeux', async () => {
  const { attachInfogreffeEvidence } = await import('../src/index.js');
  const before = { agoStatut: 'a_suivre', depose: false, workflow: { pv_archive: false }, collaboratorSubmission: { status: 'submitted', submittedBy: 'user-a' }, adminValidation: { status: 'pending' } };
  const after = attachInfogreffeEvidence(before, { detectedStatus: 'Déposé', importedBy: 'user-b' });
  assert.equal(after.agoStatut, 'a_suivre');
  assert.equal(after.depose, false);
  assert.deepEqual(after.collaboratorSubmission, before.collaboratorSubmission);
  assert.deepEqual(after.adminValidation, before.adminValidation);
  assert.equal(after.externalChecks.infogreffe.humanReviewStatus, 'pending');
});

test('importe le CSV Infogreffe avec les statuts par exercice sans assimiler Non listé à Non déposé', async () => {
  const { parseAgoCsv } = await import('../src/index.js');
  const csv = '\uFEFF"Société";"SIREN";"Forme";"2024";"2025";"Résultat Infogreffe";"Dernier contrôle"\r\n"Société A";"123456789";"SARL";"Déposé";"Non déposé";"Non déposé : 2025";"2026-12-11T09:00:00Z"\r\n"Société B";"987654321";"";"Non listé";"";"À vérifier";"2026-12-11T09:01:00Z"';
  const parsed = parseAgoCsv(csv);
  assert.equal(parsed.schema, 'suivi-ago-csv/1');
  assert.equal(parsed.clients.length, 2);
  assert.deepEqual(parsed.clients[0].exercises.map(x => [x.year, x.detectedStatus]), [[2024, 'Déposé'], [2025, 'Non déposé']]);
  assert.equal(parsed.clients[1].exercises[0].detectedStatus, 'À vérifier');
  assert.equal(parsed.clients[1].exercises[0].rawStatus, 'Non listé');
});

test('refuse les SIREN dupliqués dans le CSV et ignore les lignes vides sans SIREN', async () => {
  const { parseAgoCsv } = await import('../src/index.js');
  const csv = 'Société;SIREN;2025\nA;123456789;Déposé\nB;123456789;Non déposé\n; ;';
  assert.throws(() => parseAgoCsv(csv), /plusieurs fois/);
});


test('règles AGE / AGO partagées : formes, échéance à six mois et statut non concerné', async () => {
  const { getAnnualAssemblyProfile, getAnnualAssemblyDeadline, getAnnualAssemblyStatus, isAnnualAssemblyLate } = await import('../src/index.js');
  assert.equal(getAnnualAssemblyProfile({ formeJuridique: 'SCI' }).forcedStatus, 'non_concerne');
  assert.equal(getAnnualAssemblyProfile({ formeJuridique: 'EI' }).annualAssemblyApplicable, false);
  assert.equal(getAnnualAssemblyDeadline({ dateCloture: '2025-12-31' }, 2025), '2026-06-30');
  assert.equal(getAnnualAssemblyStatus({ agoStatut: 'non_applicable' }), 'non_concerne');
  assert.equal(isAnnualAssemblyLate({ agoStatut: 'a_suivre' }, { dateCloture: '2025-12-31' }, 2025, '2026-07-01'), true);
});

test('la date calendaire des règles AGE / AGO utilise le fuseau local', async () => {
  const { isAnnualAssemblyLate } = await import('../src/index.js');
  const OriginalDate = globalThis.Date;
  const originalTz = process.env.TZ;
  process.env.TZ = 'Europe/Paris';
  class FixedLocalDate extends OriginalDate {
    constructor(...args) { super(...(args.length ? args : ['2026-07-01T00:30:00+02:00'])); }
    static now() { return new OriginalDate('2026-07-01T00:30:00+02:00').getTime(); }
  }
  globalThis.Date = FixedLocalDate;
  try {
    assert.equal(isAnnualAssemblyLate({ agoStatut: 'a_suivre' }, { dateCloture: '2025-12-31' }, 2025), true);
  } finally { globalThis.Date = OriginalDate; if (originalTz === undefined) delete process.env.TZ; else process.env.TZ = originalTz; }
});

test('moteur AGE / AGO partagé : calcul des indicateurs de clôture et validation quatre yeux', async () => {
  const { isAgoCompleted, summarizeAgoRows } = await import('../src/index.js');
  const row = { profile: { annualAssemblyApplicable: true, depositRequired: true }, record: { agoStatut: 'tenue', _validationRequired: true, workflow: { pv_archive: true }, collaboratorSubmission: { status: 'submitted' }, adminValidation: { status: 'validated' }, depose: false }, isLate: false };
  assert.equal(isAgoCompleted(row), true);
  const summary = summarizeAgoRows([row, { profile: { annualAssemblyApplicable: true }, record: { agoStatut: 'a_suivre' }, isLate: true }]);
  assert.equal(summary.total, 2);
  assert.equal(summary.done, 1);
  assert.equal(summary.pending, 1);
  assert.equal(summary.late, 1);
  assert.equal(summary.depositPending, 1);
});
