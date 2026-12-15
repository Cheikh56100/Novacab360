import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBankFlows, extractFlowMetadata, parseEuroCents } from '../src/flow-engine.js';
import { analyzeFlow, classifyOperation } from '../src/decision-engine.js';
import { createClientProfile, findApplicableRule, activityContext, validateClientProfileForDossier } from '../src/profile-engine.js';
import { persistValidatedCorrection, recordValidatedCorrection } from '../src/learning-store.js';
import { demoProfile, fixtures } from './fixtures/accounting-flows.js';

const byId = id => fixtures.find(item => item.id === id);
const makeFlow = item => buildBankFlows(item.lines)[0];

test('parse les montants français en centimes sans ambiguïté', () => {
  assert.equal(parseEuroCents('1 234,56 €'), 123456);
  assert.equal(parseEuroCents('1.234,56 EUR'), 123456);
  assert.equal(parseEuroCents('-32,53'), -3253);
  assert.equal(parseEuroCents('illisible'), null);
});

test('associe deux lignes débit/crédit équilibrées par identité composite stable', () => {
  const flow = makeFlow(byId('supplier'));
  assert.equal(flow.status, 'ready_for_analysis');
  assert.equal(flow.lines.length, 2);
  assert.equal(flow.bankLine.account, '51200000');
  assert.equal(flow.counterparty.account, '47100000');
  assert.equal(flow.balanced, true);
  assert.equal(flow.identityConfidence, 'source_id');
});

test('réduit le niveau de confiance quand l’association repose sur un composite non vérifié', () => {
  const item = byId('supplier');
  const rows = structuredClone(item.lines).map(line => ({ ...line, sourceFlowId: '' }));
  const flow = { ...buildBankFlows(rows)[0], ...item };
  assert.equal(flow.identityConfidence, 'composite_unverified');
  const result = analyzeFlow(flow, demoProfile);
  assert.equal(result.status, 'needs_human_review');
  assert.equal(result.confidence, 0.83);
});

test('bloque les lignes non appariées, déséquilibrées, dupliquées et les associations ambiguës', () => {
  const supplierLines = byId('supplier').lines;
  assert.equal(buildBankFlows(supplierLines.slice(0, 1))[0].status, 'blocked');
  const unbalanced = structuredClone(supplierLines);
  unbalanced[1].credit = 119.99;
  assert.ok(buildBankFlows(unbalanced)[0].alerts.some(x => /non équilibrés/.test(x)));
  const duplicate = [...supplierLines, structuredClone(supplierLines[1])];
  assert.equal(buildBankFlows(duplicate)[0].duplicate, true);
  const ambiguous = [...supplierLines, { ...supplierLines[1], account: '401ACME', sourceEntryId: 'third-line' }];
  assert.equal(buildBankFlows(ambiguous)[0].status, 'blocked');
});

test('bloque une ligne avec débit et crédit simultanés ou un montant illisible', () => {
  const rows = structuredClone(byId('supplier').lines);
  rows[0].debit = 10;
  rows[0].credit = 10;
  assert.ok(buildBankFlows(rows)[0].alerts.some(x => /simultanément/.test(x)));
  rows[0].debit = 'n/a';
  assert.ok(buildBankFlows(rows)[0].alerts.some(x => /illisibles/.test(x)));
});

test('bloque les dates impossibles ou au format inconnu', () => {
  const rows = structuredClone(byId('supplier').lines);
  rows[0].date = '31/02/2026';
  assert.ok(buildBankFlows(rows)[0].alerts.some(x => /date/.test(x)));
  rows[0].date = 'tomorrow';
  assert.ok(buildBankFlows(rows)[0].alerts.some(x => /date/.test(x)));
});

test('extrait les références, codes interbancaires, pièces, commentaires bancaires et humains séparément', () => {
  const result = extractFlowMetadata({ bankLabel: 'PRLV SEPA URSSAF REF 84AB91', importComment: 'RUM:AB12345678', humanComment: 'Vérifier justificatif', attachments: ['bordereau.pdf'] });
  assert.match(result.bankText, /URSSAF/);
  assert.match(result.humanText, /Vérifier/);
  assert.ok(result.references.some(x => /84AB91/.test(x)));
  assert.ok(result.interbankCodes.includes('SEPA'));
  assert.equal(result.attachments.length, 1);
});

test('bloque un commentaire générique dont l’origine banque/collaborateur est inconnue', () => {
  const meta = extractFlowMetadata({ bankLabel: 'VIR ACME', unclassifiedComment: 'Appeler le client avant saisie' });
  assert.match(meta.unknownComment, /Appeler/);
  const item = byId('supplier');
  const flow = { ...makeFlow(item), ...item, unclassifiedComment: meta.unknownComment };
  assert.equal(analyzeFlow(flow, demoProfile).status, 'blocked');
});

test('propose avec justification une règle client confirmée pour un achat fournisseur', () => {
  const item = byId('supplier');
  const result = analyzeFlow({ ...makeFlow(item), ...item }, demoProfile);
  assert.equal(result.status, 'proposal');
  assert.equal(result.proposedAccount, '401ACME');
  assert.equal(result.decisionStage, 'rule_confirmed');
  assert.match(result.explanation, /confirmée par collab-fixture/);
  assert.equal(result.confidence, 0.97);
  assert.equal(result.supplierCandidate, 'ACME FOURNITURES');
});

test('reconnaît les frais, prélèvements sociaux et impôts mais exige une règle confirmée exacte', () => {
  for (const [fixtureId, type, account] of [['bank_fee', 'bank_fee', '62700000'], ['social', 'social_contribution', '43100000'], ['tax', 'tax', '44551000']]) {
    const item = byId(fixtureId);
    const flow = { ...makeFlow(item), ...item };
    assert.equal(classifyOperation(flow).type, type);
    assert.equal(analyzeFlow(flow, demoProfile).proposedAccount, account);
  }
});

test('laisse chèques, remises, espèces et opérations inconnues à l’arbitrage humain', () => {
  for (const id of ['cheque', 'check_remittance', 'cash_deposit', 'unknown']) {
    const item = byId(id);
    const result = analyzeFlow({ ...makeFlow(item), ...item }, demoProfile);
    assert.notEqual(result.status, 'proposal', `${id} must not be proposed`);
    assert.equal(result.proposedAccount, null);
  }
});

test('bloque commentaires contradictoires, montants sensibles et comptes absents du plan', () => {
  const contradictory = byId('human_comment_contradiction');
  assert.equal(analyzeFlow({ ...makeFlow(contradictory), ...contradictory }, demoProfile).status, 'blocked');
  const sensitive = byId('bank_fee');
  const largeLines = structuredClone(sensitive.lines);
  largeLines[0].credit = 7000;
  largeLines[1].debit = 7000;
  const large = { ...makeFlow({ ...sensitive, lines: largeLines }), ...sensitive, debitCents: 700000, creditCents: 700000 };
  assert.equal(analyzeFlow(large, demoProfile).status, 'blocked');
  const noAccountProfile = createClientProfile({ ...demoProfile, chartOfAccounts: ['51200000'] });
  assert.equal(analyzeFlow({ ...makeFlow(sensitive), ...sensitive }, noAccountProfile).status, 'blocked');
});

test('bloque une nature bancaire incompatible avec le commentaire humain', () => {
  const item = byId('bank_fee');
  const flow = { ...makeFlow(item), ...item, humanComment: 'Paiement fournisseur ACME' };
  assert.equal(analyzeFlow(flow, demoProfile).status, 'blocked');
  assert.match(analyzeFlow(flow, demoProfile).alerts[0], /contradictoires/);
});

test('le code NAF reste un indice et ne remplace jamais une activité vérifiée', () => {
  const ctx = activityContext(demoProfile);
  assert.equal(ctx.activity, '');
  assert.equal(ctx.nafIsEvidenceOnly, true);
  assert.match(ctx.warning, /NAF seul/);
  const sectorProfile = createClientProfile({ nafCode: '9602A', rules: { sector: [{ matchText: 'ACME', account: '401SECTOR', status: 'confirmed', confirmedBy: 'user', confirmedAt: '2026-01-01', validationEventId: 'v1', reason: 'fixture' }] } });
  assert.equal(findApplicableRule(sectorProfile, 'ACME').rule, null);
});

test('les règles sont hiérarchisées client, secteur, cabinet et seules les règles confirmées concordant exactement matchent', () => {
  const profile = createClientProfile({ rules: {
    client: [{ matchText: 'ACME', account: '401ACME', status: 'proposed' }],
    sector: [{ matchText: 'ACME', account: '401SECTOR', status: 'confirmed', version: 2, confirmedBy: 'user', confirmedAt: '2026-01-01', validationEventId: 'v1', reason: 'fixture' }],
    cabinet: [{ matchText: 'ACME', account: '401CAB', status: 'confirmed', confirmedBy: 'user', confirmedAt: '2026-01-01', validationEventId: 'v2', reason: 'fixture' }]
  }, verifiedActivity: 'Services', activityVerifiedAt: '2026-01-01', activityEvidence: ['source interne vérifiée'] });
  assert.equal(findApplicableRule(profile, 'ACME').scope, 'sector');
  assert.equal(findApplicableRule(profile, 'ACME PLUS').rule, null);
});

test('refuse un profil sans seuil, plan client exact ou preuve de validation des règles', () => {
  const bad = validateClientProfileForDossier({ clientName: 'Autre dossier', chartOfAccounts: ['51200000'], rules: { client: [{ matchText: 'ACME', account: '401ACME', status: 'confirmed' }] }, policy: {} }, 'Société Démo');
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 3);
  const goodRaw = { ...demoProfile, clientName: 'Société Démo' };
  assert.equal(validateClientProfileForDossier(goodRaw, 'Société Démo').ok, true);
  assert.equal(validateClientProfileForDossier({ ...goodRaw, policy: { ...goodRaw.policy, minimumProposalConfidence: 0.7 } }, 'Société Démo').ok, false);
});

test('l’apprentissage exige une validation humaine existante, un auteur et une raison ; il versionne les règles', () => {
  const input = { validationStatus: 'validated', validationEventId: 'validation-7', collaboratorId: 'user-42', dossierId: 'client-9', matchText: 'ACME FOURNITURES', account: '401ACME', reason: 'Facture vérifiée et écriture validée.' };
  assert.throws(() => recordValidatedCorrection({ ...input, validationStatus: 'proposed' }), /validation humaine/);
  const first = recordValidatedCorrection(input);
  assert.equal(first.rule.version, 1);
  const second = recordValidatedCorrection({ ...input, priorRule: first.rule, exceptionToRuleId: first.rule.id });
  assert.equal(second.rule.version, 2);
  assert.equal(second.event.exceptionToRuleId, first.rule.id);
  assert.throws(() => recordValidatedCorrection({ ...input, account: '51200000' }), /512/);
});

test('persiste uniquement une correction validée, versionne la règle et journalise son auteur', async () => {
  const state = { accountingProfiles: { 'societe demo': { ...demoProfile, clientId: 'societe demo', clientName: 'Société Démo' } }, accountingRuleEvents: [] };
  const storage = { async get() { return state; }, async set(value) { Object.assign(state, value); } };
  const correction = { validationStatus: 'validated', validationEventId: 'human-validation-1', collaboratorId: 'user-42', dossierId: 'societe demo', scope: 'client', matchText: 'NOUVEAU FOURNISSEUR', account: '401ACME', reason: 'Facture originale contrôlée et écriture validée.' };
  const verifyValidationEvent = async ({ eventId }) => ({ valid: eventId === 'human-validation-1' });
  await assert.rejects(() => persistValidatedCorrection({ storage, dossierKey: 'societe demo', correction }), /Vérificateur d’événement serveur absent/);
  await assert.rejects(() => persistValidatedCorrection({ storage, dossierKey: 'societe demo', correction: { ...correction, validationStatus: 'proposed' }, verifyValidationEvent }), /validation humaine/);
  await assert.rejects(() => persistValidatedCorrection({ storage, dossierKey: 'societe demo', correction, verifyValidationEvent: async () => ({ valid: false }) }), /non vérifié/);
  const stored = await persistValidatedCorrection({ storage, dossierKey: 'societe demo', correction, verifyValidationEvent });
  assert.equal(stored.rule.version, 1);
  assert.equal(state.accountingProfiles['societe demo'].rules.client.at(-1).confirmedBy, 'user-42');
  assert.equal(state.accountingRuleEvents[0].validationEventId, 'human-validation-1');
});
