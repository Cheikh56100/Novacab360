import { createClientProfile } from '../../src/profile-engine.js';

const rules = [
  ['FRAIS BANCAIRES', '62700000'],
  ['ACME FOURNITURES', '401ACME'],
  ['URSSAF', '43100000'],
  ['DGFIP TVA', '44551000']
].map(([matchText, account], i) => ({ id: `rule-${i + 1}`, version: 1, matchText, account, status: 'confirmed', confirmedBy: 'collab-fixture', confirmedAt: '2026-01-01T10:00:00Z', validationEventId: `validation-fixture-${i + 1}`, reason: 'Écriture fictive vérifiée.' }));

export const demoProfile = createClientProfile({
  clientId: 'fixture-client', clientName: 'Société Démo', nafCode: '9602A',
  sourceSystem: 'myunisoft', sourceSocietyId: 'fixture-society', sourceFetchedAt: new Date().toISOString(), sourceAccountCount: 6, sourcePages: 1,
  declaredActivity: 'Coiffure', verifiedActivity: '',
  chartOfAccounts: ['401ACME', '43100000', '44551000', '62700000', '47100000', '51200000'].map(code => ({ code, label: `Compte ${code}`, active: true })),
  rules: { client: rules },
  policy: { minimumProposalConfidence: 0.9, sensitiveAmountCents: 500000, requireAttachmentAboveCents: 200000 }
});

function flow(id, bankLabel, counterLabel, cents, direction = 'out', extras = {}) {
  const bankDebit = direction === 'in' ? cents : 0;
  const bankCredit = direction === 'out' ? cents : 0;
  return [
    { sourceFlowId: id, date: '2026-04-15', journal: 'BQ', piece: `P-${id}`, account: '51200000', label: bankLabel, debit: bankDebit / 100, credit: bankCredit / 100, bankLabel, ...extras.bank },
    { sourceFlowId: id, date: '2026-04-15', journal: 'BQ', piece: `P-${id}`, account: '47100000', label: counterLabel, debit: bankCredit / 100, credit: bankDebit / 100, ...extras.counterparty }
  ];
}

export const fixtures = [
  { id: 'supplier', lines: flow('fx-supplier', 'VIR SEPA ACME FOURNITURES', 'VIR SEPA ACME FOURNITURES', 12000), ruleMatchText: 'ACME FOURNITURES', supplier: 'ACME FOURNITURES' },
  { id: 'bank_fee', lines: flow('fx-fees', 'COMMISSION FRAIS BANCAIRES', 'COMMISSION FRAIS BANCAIRES', 1250), ruleMatchText: 'FRAIS BANCAIRES' },
  { id: 'social', lines: flow('fx-urssaf', 'PRLV URSSAF REF 84AB91', 'PRLV URSSAF REF 84AB91', 95000, 'out', { bank: { importComment: 'SEPA SDD RUM:AB12345678' } }), ruleMatchText: 'URSSAF' },
  { id: 'tax', lines: flow('fx-tax', 'PRLV DGFIP TVA REF 2026-04', 'PRLV DGFIP TVA REF 2026-04', 80000), ruleMatchText: 'DGFIP TVA', attachments: [{ name: 'avis-tva-demo.pdf', mimeType: 'application/pdf', fictional: true }] },
  { id: 'transfer', lines: flow('fx-transfer', 'VIR SEPA ACME FOURNITURES', 'VIR SEPA ACME FOURNITURES', 20000), ruleMatchText: 'ACME FOURNITURES', supplier: 'ACME FOURNITURES' },
  { id: 'cheque', lines: flow('fx-check', 'CHQ 008421', 'CHQ 008421', 3253, 'in'), ruleMatchText: 'CHQ 008421' },
  { id: 'check_remittance', lines: flow('fx-remittance', 'REM CHQ N9263231 REF 3000400928', 'REM CHQ N9263231 REF 3000400928', 3253, 'in', { bank: { importComment: 'Remise de chèques — remise fictive', attachments: ['bordereau-demo.pdf'] } }), ruleMatchText: 'REM CHQ N9263231' },
  { id: 'cash_deposit', lines: flow('fx-cash', 'VERSEMENT ESPECES GUICHET 002', 'VERSEMENT ESPECES GUICHET 002', 6000, 'in'), ruleMatchText: 'VERSEMENT ESPECES' },
  { id: 'unknown', lines: flow('fx-unknown', 'OPERATION TEST INCONNUE 7F3Q', 'OPERATION TEST INCONNUE 7F3Q', 6400), ruleMatchText: 'OPERATION TEST INCONNUE' },
  { id: 'human_comment_contradiction', lines: flow('fx-contradiction', 'COMMISSION FRAIS BANCAIRES', 'COMMISSION FRAIS BANCAIRES', 1200, 'out', { counterparty: { humanComment: 'Erreur, ne pas imputer' } }), ruleMatchText: 'FRAIS BANCAIRES' }
];
