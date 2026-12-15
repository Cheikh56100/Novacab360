import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LETTER_TYPES, addableTypes, applyToggle, buildOverviewRows, countByState, letterState, matchesFilter, missingStandardTypes,
  normalizeLetterRow, overviewStats, remainingSteps, validateLetter, worstState,
} from '../src/engagement/engagementLetters.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const L = over => ({ id: 'l1', type: 'comptabilite', label: '', sent: false, sentAt: '', clientSigned: false, clientSignedAt: '', expertSigned: false, expertSignedAt: '', clientId: 'c1', prospectId: null, ...over });
const TODAY = '2026-11-17';

test('types de lettres : comptabilité, facturation électronique et prestations exceptionnelles sont distinguées', () => {
  const ids = LETTER_TYPES.map(t => t.id);
  for (const id of ['comptabilite', 'facturation_electronique', 'prestations_exceptionnelles']) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
});

test('état d’une lettre : envoi, signature client et signature expert', () => {
  assert.equal(letterState(L()), 'to_send');
  assert.equal(letterState(L({ expertSigned: true })), 'to_send'); // l’expert a signé mais rien n’est parti
  assert.equal(letterState(L({ sent: true })), 'awaiting_both');
  assert.equal(letterState(L({ sent: true, expertSigned: true })), 'awaiting_client');
  assert.equal(letterState(L({ sent: true, clientSigned: true })), 'awaiting_expert');
  assert.equal(letterState(L({ sent: true, clientSigned: true, expertSigned: true })), 'complete');
});

test('un envoi non renseigné est distinct de « À envoyer »', () => {
  const unknown = L({ sent: null });
  assert.equal(letterState(unknown), 'not_specified');
  assert.equal(letterState(L({ sent: false })), 'to_send');
  assert.equal(letterState(L({ sent: true })), 'awaiting_both');
  assert.equal(normalizeLetterRow({ sent: null }).sent, null);
});

test('étapes restantes en clair', () => {
  assert.deepEqual(remainingSteps(L()), ['envoi au client', 'signature du client', 'signature de l’expert']);
  assert.deepEqual(remainingSteps(L({ sent: true, clientSigned: true })), ['signature de l’expert']);
  assert.deepEqual(remainingSteps(L({ sent: true, clientSigned: true, expertSigned: true })), []);
});

test('cases à cocher : la signature du client implique l’envoi, annuler l’envoi annule la signature client', () => {
  assert.deepEqual(applyToggle(L(), 'clientSigned', true, TODAY), { clientSigned: true, clientSignedAt: TODAY, sent: true, sentAt: TODAY });
  const signed = L({ sent: true, sentAt: '2026-11-10', clientSigned: true, clientSignedAt: '2026-11-12', expertSigned: true, expertSignedAt: '2026-11-09' });
  assert.deepEqual(applyToggle(signed, 'sent', false, TODAY), { sent: false, sentAt: '', clientSigned: false, clientSignedAt: '' });
  // la signature de l’expert reste indépendante de l’envoi
  assert.deepEqual(applyToggle(L(), 'expertSigned', true, TODAY), { expertSigned: true, expertSignedAt: TODAY });
  assert.deepEqual(applyToggle(signed, 'expertSigned', false, TODAY), { expertSigned: false, expertSignedAt: '' });
  // une date existante n’est pas écrasée
  assert.equal(applyToggle(L({ sentAt: '2026-01-05' }), 'sent', true, TODAY).sentAt, '2026-01-05');
});

test('validation : objet obligatoire pour les prestations exceptionnelles, pas de signature client sans envoi, dates cohérentes', () => {
  assert.ok(validateLetter(L({ type: 'prestations_exceptionnelles' })).length > 0);
  assert.equal(validateLetter(L({ type: 'prestations_exceptionnelles', label: 'Cession de parts' })).length, 0);
  assert.ok(validateLetter(L({ clientSigned: true })).length > 0);
  assert.ok(validateLetter(L({ sent: true, sentAt: '2026-11-10', clientSigned: true, clientSignedAt: '2026-11-01' })).length > 0);
  assert.equal(validateLetter(L({ sent: true, sentAt: '2026-11-10', clientSigned: true, clientSignedAt: '2026-11-12' })).length, 0);
  assert.ok(validateLetter(L({ type: 'inconnu' })).length > 0);
});

test('ajout de lettres : les types standards ne sont pas dupliqués, les prestations exceptionnelles peuvent l’être', () => {
  const have = [L({ type: 'comptabilite' }), L({ id: 'l2', type: 'prestations_exceptionnelles', label: 'A' })];
  assert.deepEqual(missingStandardTypes(have), ['facturation_electronique']);
  const ids = addableTypes(have).map(t => t.id);
  assert.ok(!ids.includes('comptabilite'));
  assert.ok(ids.includes('prestations_exceptionnelles'));
  assert.ok(ids.includes('facturation_electronique'));
});

test('regroupements : pire état d’un groupe et compteurs', () => {
  const list = [L({ sent: true, clientSigned: true, expertSigned: true }), L({ id: 'l2', sent: true }), L({ id: 'l3' })];
  assert.equal(worstState(list), 'to_send');
  assert.equal(worstState([]), null);
  assert.deepEqual(countByState(list), { not_specified: 0, to_send: 1, awaiting_both: 1, awaiting_client: 0, awaiting_expert: 0, complete: 1 });
});

test('vue d’ensemble : un dossier par ligne, lettres rattachées au client ou au prospect, filtres et indicateurs', () => {
  const clients = [{ id: 'c1', nom: 'Alpha' }, { id: 'c2', nom: 'Beta' }];
  const prospects = [{ id: 'p1', name: 'Gamma', convertedClientId: null }];
  const letters = [
    L({ id: 'a', clientId: 'c1', type: 'comptabilite', sent: true, clientSigned: true, expertSigned: true }),
    L({ id: 'b', clientId: 'c1', type: 'facturation_electronique' }),
    L({ id: 'c', clientId: null, prospectId: 'p1', type: 'comptabilite', sent: true }),
    L({ id: 'd', clientId: 'hors-perimetre', type: 'comptabilite' }),
  ];
  const rows = buildOverviewRows({ clients, prospects, letters });
  assert.deepEqual(rows.map(r => r.name), ['Alpha', 'Beta', 'Gamma']);
  assert.equal(rows[0].letters.length, 2);
  assert.equal(rows[2].kind, 'prospect');
  assert.equal(matchesFilter(rows[0], 'to_send'), true);
  assert.equal(matchesFilter(rows[0], 'complete'), false);
  assert.equal(matchesFilter(rows[1], 'no_accounting'), true);
  assert.equal(matchesFilter(rows[2], 'awaiting_client'), true);
  const st = overviewStats(rows);
  assert.equal(st.folders, 3); assert.equal(st.letters, 3); assert.equal(st.toSend, 1); assert.equal(st.complete, 1); assert.equal(st.withoutAccounting, 1);
});

test('normalisation d’une ligne Supabase', () => {
  const n = normalizeLetterRow({ id: 'x', portefeuille_id: 'p', client_id: 'c', prospect_id: null, letter_type: 'facturation_electronique', sent: true, sent_at: '2026-11-03', client_signed: false, expert_signed: 't', history: null });
  assert.equal(n.sent, true); assert.equal(n.sentAt, '2026-11-03'); assert.equal(n.expertSigned, true); assert.deepEqual(n.history, []);
});

test('migration : table de suivi sans suppression de données, RLS par portefeuille, rattachement prospect → client', () => {
  const sql = read('supabase/migrations/20261227_pilotage_engagement_letters_tracking.sql');
  assert.match(sql, /create table if not exists public\.pilotage_engagement_letters/);
  for (const type of ['comptabilite', 'facturation_electronique', 'prestations_exceptionnelles']) assert.match(sql, new RegExp(`'${type}'`));
  assert.match(sql, /client_signed boolean/); assert.match(sql, /expert_signed boolean/); assert.match(sql, /sent boolean/);
  assert.match(sql, /check \(not client_signed or sent\)/);
  assert.match(sql, /enable row level security/);
  for (const op of ['read', 'insert', 'update', 'delete']) assert.match(sql, new RegExp(`create policy pilotage_engagement_letters_${op}`));
  assert.match(sql, /t\.portefeuille_id = pilotage_engagement_letters\.portefeuille_id/);
  assert.match(sql, /pilotage_engagement_letters_attach_client/);
  assert.match(sql, /set client_id = new\.converted_client_id/);
  assert.doesNotMatch(sql, /drop\s+table/i);
  assert.doesNotMatch(sql, /delete\s+from\s+public\.(clients|missions|ldm_)/i);
  assert.doesNotMatch(sql, /service_role/i);
});

test('migration : l’état d’envoi peut être non renseigné sans changer le défaut des nouvelles lettres', () => {
  const sql = read('supabase/migrations/20270103_pilotage_engagement_letters_unknown_sent_state.sql');
  assert.match(sql, /alter column sent drop not null/i);
  assert.match(sql, /DEFAULT false/i);
});

test('périmètre : plus de devis, de chiffrage ni de rédaction de lettres dans l’application', () => {
  assert.ok(!fs.existsSync(path.join(root, 'src/ldm')), 'ancien dossier src/ldm supprimé');
  const files = ['src/main.jsx', 'src/clients/ClientCreationPage.jsx', 'src/engagement/EngagementLettersPanel.jsx', 'src/administration/AdministrationHubPage.jsx', 'src/SettingsPage.jsx'];
  for (const f of files) {
    const src = read(f);
    assert.doesNotMatch(src, /calculateQuote|renderTemplate|pricing_items|ldm_templates|Imprimer \/ enregistrer le devis|Barème/, f);
  }
  const main = read('src/main.jsx');
  assert.doesNotMatch(main, /EngagementLettersPage/);
  assert.doesNotMatch(main, /go\('letters'\)/);
  assert.ok(!fs.existsSync(path.join(root, 'src/engagement/EngagementLettersPage.jsx')), 'le suivi des lettres se gère dans Administration');
  assert.match(main, /Création de clients/);
  assert.doesNotMatch(main, /Prospects & offres/);
});

test('interface : suivi accessible depuis la création de client et la fiche client', () => {
  const creation = read('src/clients/ClientCreationPage.jsx');
  assert.match(creation, /<EngagementLettersPanel ownerKind="prospect"/);
  const profile = read('src/clients/ClientProfilePage.jsx');
  assert.match(profile, /<EngagementLettersPanel ownerKind="client"/);
  assert.match(profile, /\['documents','Fiche client'/);
  assert.match(profile, /tab==='documents'&&<Section title="Lettres de mission"/);
  const panel = read('src/engagement/EngagementLettersPanel.jsx');
  for (const label of ['Envoyée au client', 'Signée par le client', 'Signée par l’expert']) assert.match(panel, new RegExp(label));
});

test('LCB-FT : les règles d’approbation ne dépendent plus de l’ancien module de lettres', () => {
  for (const f of ['src/lcbft/QuestionnairePanel.jsx', 'src/lcbft/questionnaireLogic.js']) assert.match(read(f), /approvalSettings/);
});
