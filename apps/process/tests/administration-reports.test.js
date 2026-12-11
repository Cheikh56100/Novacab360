import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEbicsRegister, buildExceptionalRows, buildFeRegister, buildLetterRegister } from '../src/administration/adminHub.js';
import { REPORT_FRAMES, SCOPE_ALL_CDM, SCOPE_CABINET, buildFrameReport, buildReports, listCdms, renderReportsHtml, reportFileTitle } from '../src/administration/adminReports.js';

const read = f => fs.readFileSync(f, 'utf8');
const C = (id, nom, cdm) => ({ id, nom, siren: '', siret: '', ...(cdm ? { chefMissionName: cdm } : {}) });
const L = (over = {}) => ({ id: `l${Math.random()}`, clientId: '1', type: 'comptabilite', label: '', sent: false, clientSigned: false, expertSigned: false, sentAt: '', clientSignedAt: '', expertSignedAt: '', ...over });
const clients = [C('1', 'Alpha', 'Annie'), C('2', 'Beta', 'Annie'), C('3', 'Gamma', 'Bruno'), C('4', 'Delta')];

test('les quatre cadres ont un rapport', () => {
  assert.deepEqual(Object.keys(REPORT_FRAMES), ['ebics', 'lm', 'fe', 'exceptional']);
});

test('CDM : liste triée, « Non attribué » en dernier', () => {
  const rows = buildLetterRegister({ clients, letters: [], type: 'comptabilite' });
  assert.deepEqual(listCdms(rows), ['Annie', 'Bruno', 'Non attribué']);
});

test('lettres de mission : rapport cabinet = synthèse par CDM + dossiers à traiter ; rapport CDM = ses dossiers seulement', () => {
  const letters = [L({ clientId: '1', sent: true, clientSigned: true, expertSigned: true }), L({ clientId: '2', sent: true }), L({ clientId: '3' })];
  const rows = buildLetterRegister({ clients, letters, type: 'comptabilite' });
  const cabinet = buildFrameReport({ frame: 'lm', rows });
  assert.equal(cabinet.cdmTable.rows.length, 3);
  assert.equal(cabinet.todo.rows.length, 3);                                 // Beta, Gamma, Delta (Alpha complète)
  assert.deepEqual(cabinet.todoSections.map(s => s.title), ['Non suivis (1)', 'À envoyer (1)', 'Envoi à vérifier (0)', 'Envoyée · signatures attendues (1)', 'En attente du client (0)', 'En attente de l’expert (0)']);
  assert.deepEqual(cabinet.todoSections[0].rows.map(r => r[0].text), ['Delta']);
  assert.deepEqual(cabinet.todoSections[3].rows.map(r => r[0].text), ['Beta']);
  assert.deepEqual(cabinet.done.rows.map(r => r[0].text), ['Alpha']);
  assert.equal(cabinet.done.head.at(-1), 'Statut');
  assert.deepEqual(cabinet.done.rows[0].slice(-1).map(c => c.text), ['Complète']);
  assert.equal(cabinet.todo.head[1], 'CDM');
  const annie = buildFrameReport({ frame: 'lm', rows, cdm: 'Annie' });
  assert.equal(annie.cdmTable, null);
  assert.equal(annie.todo.rows.length, 1);                                    // Beta
  assert.equal(annie.todo.head.includes('CDM'), false);
  assert.equal(annie.kpis[0].value, '2');                                    // 2 dossiers actifs pour Annie
  assert.match(annie.title, /Annie/);
});

test('facturation électronique : un dossier à lettre complète reste à traiter tant que diagnostic / plateforme / inscription manquent', () => {
  const letters = [L({ clientId: '1', type: 'facturation_electronique', sent: true, clientSigned: true, expertSigned: true }), L({ clientId: '2', type: 'facturation_electronique', sent: true, clientSigned: true, expertSigned: true })];
  const followups = [
    { clientId: '1', diagnosticDone: true, paChosenByClient: true, paName: '', directoryRegistered: true },
    { clientId: '2', diagnosticDone: true, paName: 'Septeo', directoryRegistered: false },
  ];
  const rows = buildFeRegister({ clients: clients.slice(0, 2), letters, followups });
  const m = buildFrameReport({ frame: 'fe', rows });
  assert.deepEqual(m.done.rows.map(r => r[0].text), ['Alpha']);                                  // PA choisie par le client + inscrite = à jour
  assert.equal(m.done.head.at(-1), 'Statut FE');
  assert.deepEqual(m.done.rows[0].slice(-1).map(c => c.text), ['Pris en compte']);
  assert.equal(m.todo.rows.length, 1);
  assert.ok(m.todoSections.some(s => s.title === 'Dispositif FE à compléter (1)'));
  assert.ok(m.kpis.some(k => k.label.includes('1 choix client') && k.value === '2'));
  const html = renderReportsHtml([m]);
  assert.match(html, /Septeo/);
});

test('facturation électronique : le choix de PA par le client est comptabilisé sans lettre de mission', () => {
  const rows = buildFeRegister({
    clients: [C('1', 'Client sans lettre')],
    letters: [],
    followups: [{ clientId: '1', diagnosticDone: true, paChosenByClient: true, paName: '', directoryRegistered: true }],
  });
  const report = buildFrameReport({ frame: 'fe', rows });
  assert.equal(report.kpis.find(k => k.label.includes('choix client')).value, '1');
  assert.equal(report.todo.rows.length, 0);
  assert.deepEqual(report.done.rows.map(r => r[0].text), ['Client sans lettre']);
  assert.match(report.done.title, /sans condition de lettre de mission/);
});

test('EBICS : dossiers non équipés avec banques, statut et motif', () => {
  const P = (client_id, bank, st) => ({ id: `${client_id}${bank}`, client_id, category: 'ebics', ebics_bank_name: bank, ebics_bank_status: st, ebics_is_active: true, status: 'in_progress' });
  const rows = buildEbicsRegister({ clients, procedures: [P('1', 'Qonto', 'validated'), P('2', 'LCL', 'blocked')], reasons: { 3: { reason: 'client_refusal', comment: 'Préfère le papier' } } });
  const m = buildFrameReport({ frame: 'ebics', rows });
  assert.equal(m.sections.length, 5);
  assert.deepEqual(m.sections.map(x => x.title), ['Dossiers en cours (0)', 'Dossiers à équiper / à lancer (2)', 'Refus client (1)', 'Dossiers équipés (1)', 'Suivi des rejets bancaires (1)']);
  assert.deepEqual(m.sections[3].rows.map(r => r[0].text), ['Alpha']);
  assert.deepEqual(m.sections[2].rows.map(r => r.at(-1).text), ['Refus du client — Préfère le papier']);
  const html = renderReportsHtml([m]);
  assert.match(html, /Équipé/);
  assert.match(html, /Rejet banque/); assert.match(html, /Refus du client — Préfère le papier/);
});

test('lettres exceptionnelles : une ligne par lettre, synthèse par CDM', () => {
  const letters = [L({ clientId: '1', type: 'prestations_exceptionnelles', label: 'Cession' }), L({ clientId: '1', type: 'prestations_exceptionnelles', label: 'Filiale', sent: true, clientSigned: true, expertSigned: true }), L({ clientId: '3', type: 'prestations_exceptionnelles', label: 'Siège' })];
  const rows = buildExceptionalRows({ clients, letters });
  const m = buildFrameReport({ frame: 'exceptional', rows });
  assert.equal(m.todo.rows.length, 2);
  assert.deepEqual(m.done.rows.map(r => r[0].text), ['Alpha']);
  assert.equal(m.done.head.at(-1), 'Statut');
  assert.deepEqual(m.done.rows[0].slice(-1).map(c => c.text), ['Complète']);
  assert.deepEqual(m.cdmTable.rows.map(r => [r.cdm, r.letters]), [['Annie', 2], ['Bruno', 1]]);
});

test('portées : cabinet, un CDM, ou un rapport par CDM (une page chacun)', () => {
  const rows = buildLetterRegister({ clients, letters: [], type: 'comptabilite' });
  assert.equal(buildReports({ frame: 'lm', rows, scope: SCOPE_CABINET }).length, 1);
  assert.equal(buildReports({ frame: 'lm', rows, scope: 'Bruno' }).length, 1);
  const all = buildReports({ frame: 'lm', rows, scope: SCOPE_ALL_CDM });
  assert.equal(all.length, 3);
  const html = renderReportsHtml(all);
  assert.equal((html.match(/class="report break"/g) || []).length, 2);        // saut de page avant chaque CDM sauf le premier
  assert.throws(() => buildFrameReport({ frame: 'inconnu', rows }));
});

test('le HTML du rapport échappe les noms et imprime automatiquement', () => {
  const rows = buildLetterRegister({ clients: [C('9', '<img src=x onerror=alert(1)>', 'A&B')], letters: [], type: 'comptabilite' });
  const html = renderReportsHtml(buildReports({ frame: 'lm', rows }), { cabinet: 'Cabinet <X>', author: 'Moi', title: 'T' });
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x/); assert.match(html, /A&amp;B/); assert.match(html, /Cabinet &lt;X&gt;/);
  assert.match(html, /Édition Novacab Process/);
  assert.doesNotMatch(html, /édité par Moi|Moi/);
  assert.match(html, /Lettres complètes/);
  assert.match(html, /Aucun dossier à jour pour le moment\.|Alpha/);
  assert.match(html, /window\.print\(\)/);
  assert.match(html, /size:A4 landscape/);
  assert.match(renderReportsHtml([]), /Aucun chargé de mission/);
});

test('nom du fichier PDF', () => {
  const d = new Date('2026-11-17T10:00:00Z');
  assert.equal(reportFileTitle({ frame: 'ebics', scope: SCOPE_CABINET, date: d }), 'EBICS — cabinet — 2026-11-17');
  assert.equal(reportFileTitle({ frame: 'fe', scope: 'Annie', date: d }), 'Facturation électronique — Annie — 2026-11-17');
});

test('interface : l’export PDF est proposé dans chacun des quatre cadres', () => {
  const page = read('src/administration/AdministrationHubPage.jsx');
  for (const t of ['<ReportExport frame={kind}', '<ReportExport frame="ebics"', '<ReportExport frame="exceptional"', 'Rapport général du cabinet', 'Un rapport par chef de mission', 'Exporter en PDF']) assert.ok(page.includes(t), t);
});
