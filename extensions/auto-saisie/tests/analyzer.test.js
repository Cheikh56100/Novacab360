import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText, parsePortfolioRows, classifyBankEntry, makeRuleKey, isAuthorizedPilotDossier, isSupportedAnalysisPage } from '../src/analyzer.js';

test('normalise les accents, espaces et caractères des libellés', () => {
  assert.equal(normalizeText('  Paiement   CB – LEROY MÉRLIN  '), 'PAIEMENT CB LEROY MERLIN');
});

test('repère les dossiers et les compteurs du flux bancaire', () => {
  const result = parsePortfolioRows([['ATI INVEST', '2'], ['A&D RESTOS', '0'], ['AE BAT', '1']], ['Dossier', 'Flux bancaire']);
  assert.equal(result.supported, true);
  assert.equal(result.dossierCount, 3);
  assert.equal(result.dossiersWithBankWork, 2);
  assert.equal(result.bankPendingTotal, 3);
});

test('reste prudent lorsque les colonnes attendues sont absentes', () => {
  assert.equal(parsePortfolioRows([['ATI INVEST']], ['Dossier']).supported, false);
});

test('signale un compte 471 sans inventer de compte de destination', () => {
  const result = classifyBankEntry({ account: '471000', mainLabel: 'PAIEMENT CB', complementaryText: 'LEROY MERLIN', activity: 'BTP' });
  assert.equal(result.status, 'suspense');
  assert.equal(result.suggestedAccount, undefined);
});

test('protège le compte bancaire 512 contre toute proposition de remplacement', () => {
  const result = classifyBankEntry({ account: '512000', mainLabel: 'VIREMENT FOURNISSEUR', rules: { 'VIREMENT FOURNISSEUR': { vendorKey: 'VIREMENT FOURNISSEUR', account: '401FOURN' } } });
  assert.equal(result.status, 'protected');
  assert.equal(result.suggestedAccount, undefined);
});

test('propose uniquement une imputation précédemment confirmée par un humain', () => {
  const vendor = makeRuleKey('PAIEMENT CB', 'LEROY MERLIN GENNEVILLIERS');
  const rules = { [vendor]: { vendorKey: vendor, account: '401LEROYME', source: 'human_confirmed' } };
  const result = classifyBankEntry({ account: '471000', mainLabel: 'PAIEMENT CB', complementaryText: 'LEROY MERLIN GENNEVILLIERS', rules });
  assert.equal(result.status, 'suggested');
  assert.equal(result.suggestedAccount, '401LEROYME');
  assert.equal(result.confidence, 'high');
});

test('ignore les règles non confirmées et les correspondances par sous-chaîne', () => {
  const key = makeRuleKey('PAIEMENT CB', 'LEROY MERLIN');
  const unconfirmed = { [key]: { vendorKey: key, account: '401LEROYME', source: 'proposal' } };
  assert.notEqual(classifyBankEntry({ account: '471000', mainLabel: 'PAIEMENT CB', complementaryText: 'LEROY MERLIN', rules: unconfirmed }).status, 'suggested');
  const confirmed = { [key]: { vendorKey: key, account: '401LEROYME', source: 'human_confirmed' } };
  const unrelated = classifyBankEntry({ account: '471000', mainLabel: 'PAIEMENT CB', complementaryText: 'LEROY MERLIN EXPRESS', rules: confirmed });
  assert.notEqual(unrelated.status, 'suggested');
  assert.equal(unrelated.suggestedAccount, undefined);
});

test('les propositions issues de règles exactes portent un score et une origine explicites', () => {
  const key = makeRuleKey('PAIEMENT CB', 'LEROY MERLIN');
  const result = classifyBankEntry({ account: '471000', mainLabel: 'PAIEMENT CB', complementaryText: 'LEROY MERLIN', rules: { [key]: { vendorKey: key, account: '401LEROYME', source: 'human_confirmed' } } });
  assert.equal(result.confidenceScore, 0.96);
  assert.equal(result.decisionSource, 'exact_human_confirmed_rule');
});

test('ne traite pas un compte courant non mémorisé comme une imputation validée', () => {
  const result = classifyBankEntry({ account: '606300', mainLabel: 'ACHAT FOURNITURES', complementaryText: 'FOURNISSEUR INCONNU' });
  assert.equal(result.status, 'observed');
  assert.equal(result.suggestedAccount, undefined);
});

test('verrouillage pilote : accepte uniquement le nom exact normalisé du dossier', () => {
  assert.equal(isAuthorizedPilotDossier('BENGAL COIFFURE', 'Bengal Coiffure'), true);
  assert.equal(isAuthorizedPilotDossier('BENGAL COIFFURE', 'BENGAL COIFFURE SARL'), false);
  assert.equal(isAuthorizedPilotDossier('AUTRE DOSSIER', 'BENGAL COIFFURE'), false);
  assert.equal(isAuthorizedPilotDossier('', 'BENGAL COIFFURE'), false);
});

test('limite les analyses au portefeuille et aux flux bancaires en attente', () => {
  assert.equal(isSupportedAnalysisPage('bank_pending'), true);
  assert.equal(isSupportedAnalysisPage('portfolio'), true);
  for (const page of ['new_entry', 'unknown', 'lettrage', 'other_flows', 'responses']) assert.equal(isSupportedAnalysisPage(page), false);
});

import { resolveActiveDossier } from '../src/analyzer.js';
const bar = (text, extra = {}) => ({ source: 'topbar', text, active: false, top: 13, left: 170, ...extra });

test('reconnaît le dossier pilote quand c’est le seul onglet ouvert (cas MyUnisoft)', () => {
  const r = resolveActiveDossier([{ source: 'title', text: 'MyUnisoft', top: null }, bar('BENGAL COIFFURE')], 'Bengal Coiffure');
  assert.equal(r.ok, true);
});

test('bloque si le dossier pilote est ouvert mais qu’un autre onglet est actif ou indéterminé', () => {
  const r = resolveActiveDossier([bar('BENGAL COIFFURE'), bar('AUTRE SOCIETE', { left: 300 })], 'BENGAL COIFFURE');
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'ambiguous');
});

test('accepte le pilote si son onglet porte un marqueur actif, même avec d’autres onglets', () => {
  const r = resolveActiveDossier([bar('BENGAL COIFFURE', { active: true }), bar('AUTRE SOCIETE', { left: 300 })], 'BENGAL COIFFURE');
  assert.equal(r.ok, true);
});

test('bloque un autre dossier et ignore un nom présent hors de la barre d’onglets', () => {
  assert.equal(resolveActiveDossier([bar('AUTRE SOCIETE')], 'BENGAL COIFFURE').ok, false);
  assert.equal(resolveActiveDossier([{ source: 'selector', text: 'BENGAL COIFFURE', top: 400, active: false }], 'BENGAL COIFFURE').ok, false);
});


test('laisse une remise de chèque du 471 en attente sans proposer de compte cible', () => {
  const result = classifyBankEntry({ account: '47100000', mainLabel: 'REM CHQ N9263231', complementaryText: 'REF3000400928' });
  assert.equal(result.status, 'cheque_to_hold');
  assert.equal(result.suggestedAccount, undefined);
  assert.match(result.reason, /collaborateur|gérant/i);
});

test('reconnaît les chèques déjà isolés en 472 comme attente volontaire', () => {
  const result = classifyBankEntry({ account: '47200000', mainLabel: 'REMISE DE CHEQUE', complementaryText: 'CLIENT NON IDENTIFIE' });
  assert.equal(result.status, 'intentional_hold');
  assert.equal(result.suggestedAccount, undefined);
});

test('ne touche jamais à la ligne bancaire 512 même si le libellé mentionne un chèque', () => {
  const result = classifyBankEntry({ account: '51200000', mainLabel: 'REM CHQ N9263231' });
  assert.equal(result.status, 'protected');
  assert.equal(result.suggestedAccount, undefined);
});
