import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  FRAMES, buildEbicsRegister, buildExceptionalRows, buildFeRegister, buildLetterRegister, cdmOf, feFollowupToDb, applyFeToggle,
  frameHeadlines, validateFeFollowup, hasPa, normalizeFeRow, FE_FILTERS, matchesEbicsFilter, matchesFeFilter, matchesLetterFilter, parseCsv, planLetterImport, followupFromImport,
  summarizeByCdm, summarizeEbics, summarizeExceptional, summarizeFe, summarizeRegister,
} from '../src/administration/adminHub.js';

const read = f => fs.readFileSync(f, 'utf8');
const C = (id, nom, extra = {}) => ({ id, nom, siren: '', siret: '', ...extra });
const L = (over = {}) => ({ id: `l${Math.random()}`, clientId: '1', type: 'comptabilite', label: '', sent: false, clientSigned: false, expertSigned: false, sentAt: '', clientSignedAt: '', expertSignedAt: '', ...over });

test('FE : les choix client sont ajoutés aux dossiers signés client sans double comptage', () => {
  const clients = Array.from({ length: 254 }, (_, i) => C(String(i + 1), `Client ${i + 1}`));
  const letters = Array.from({ length: 40 }, (_, i) => L({ clientId: String(i + 1), type: 'facturation_electronique', sent: true, clientSigned: true, expertSigned: true }));
  const followups = Array.from({ length: 7 }, (_, i) => ({ clientId: String(i + 41), paChosenByClient: true }));
  const rows = buildFeRegister({ clients, letters, followups });
  const summary = summarizeFe(rows);
  assert.equal(summary.total, 254);
  assert.equal(summary.clientSigned, 47);
  assert.equal(summary.pctSigned, 19);
  assert.equal(summary.paByClient, 7);
  assert.equal(summary.remaining, 207);
});

test('FE : une lettre non signée avec choix client est comptée une seule fois', () => {
  const clients = Array.from({ length: 254 }, (_, i) => C(String(i + 1), `Client ${i + 1}`));
  const letters = Array.from({ length: 40 }, (_, i) => L({ clientId: String(i + 1), type: 'facturation_electronique', sent: true, clientSigned: true }));
  // Le dossier 40 (I PRO BATIMENT) est choisi par le client, pas signé.
  letters[39].clientSigned = false;
  const followups = Array.from({ length: 7 }, (_, i) => ({ clientId: String(i + 40), paChosenByClient: true }));
  const summary = summarizeFe(buildFeRegister({ clients, letters, followups }));
  assert.equal(summary.sent, 40);
  assert.equal(summary.paByClient, 7);
  assert.equal(summary.clientSigned, 46);
  assert.equal(summary.remaining, 208);
});


test('I PRO BATIMENT : la reprise retire la signature client tout en gardant le choix PA', () => {
  const csv = read('reprise-excel/import-lm-facturation-electronique.csv');
  const row = csv.split(/\r?\n/).find(line => line.startsWith('I PRO BATIMENT;'));
  assert.ok(row);
  assert.equal(row.split(';')[3], 'non');
  const migration = read('supabase/migrations/20270105_pilotage_fe_ipro_batiment_signature_fix.sql');
  assert.match(migration, /client_signed = false/);
  assert.match(migration, /pa_chosen_by_client = true/);
  assert.match(migration, /I PRO BATIMENT/);
});

test('quatre cadres : EBICS, lettres de mission, facturation électronique, exceptionnelles', () => {
  assert.deepEqual(FRAMES.map(f => f.id), ['ebics', 'lm', 'fe', 'exceptional']);
});

test('le CDM vient du chef de mission, puis du directeur, puis du responsable', () => {
  assert.equal(cdmOf({ chefMissionName: 'Annie', responsableName: 'X' }), 'Annie');
  assert.equal(cdmOf({ responsableName: 'X' }), 'X');
  assert.equal(cdmOf({}), 'Non attribué');
});

test('registre lettres : un dossier actif par ligne, synthèse envoyées / signées / reste / attente cabinet', () => {
  const clients = [C('1', 'A', { chefMissionName: 'M' }), C('2', 'B', { chefMissionName: 'M' }), C('3', 'C', { chefMissionName: 'N' }), C('4', 'D')];
  const letters = [
    L({ clientId: '1', sent: true, clientSigned: true, expertSigned: true }),
    L({ clientId: '2', sent: true, clientSigned: true }),
    L({ clientId: '3', sent: false }),
    L({ clientId: '1', type: 'facturation_electronique', sent: true }),
  ];
  const rows = buildLetterRegister({ clients, letters, type: 'comptabilite' });
  assert.equal(rows.length, 4);
  const s = summarizeRegister(rows);
  assert.deepEqual([s.total, s.sent, s.clientSigned, s.remaining, s.awaitingCabinet, s.notTracked, s.toSend, s.complete, s.letterInProgress], [4, 2, 2, 2, 1, 1, 1, 1, 1]);
  assert.equal(s.pctSigned, 50);
  assert.equal(rows.filter(r => matchesLetterFilter(r, 'missing')).length, 1);
  assert.equal(rows.filter(r => matchesLetterFilter(r, 'awaiting_expert')).length, 1);
  const byCdm = summarizeByCdm(rows);
  assert.deepEqual(byCdm.map(r => r.cdm), ['M', 'N', 'Non attribué']);
  assert.equal(byCdm[0].clientSigned, 2);
});

test('le compteur Reste client ouvre exactement les dossiers sans signature client', () => {
  const clients = [C('1', 'A'), C('2', 'B'), C('3', 'C'), C('4', 'D')];
  const letters = [L({ clientId: '1', sent: true, clientSigned: true }), L({ clientId: '2', sent: false }), L({ clientId: '3', sent: true, clientSigned: false })];
  const rows = buildLetterRegister({ clients, letters, type: 'comptabilite' });
  const summary = summarizeRegister(rows);
  const filtered = rows.filter(r => matchesLetterFilter(r, 'remaining_client'));
  assert.equal(filtered.length, summary.remaining);
  assert.deepEqual(filtered.map(r => r.client.id).sort(), ['2', '3', '4']);
});

test('les lettres d’un client hors périmètre (inactif) ne sont pas comptées', () => {
  const rows = buildLetterRegister({ clients: [C('1', 'A')], letters: [L({ clientId: '99', sent: true })], type: 'comptabilite' });
  assert.equal(summarizeRegister(rows).sent, 0);
});

test('facturation électronique : la lettre et le suivi complémentaire sont croisés', () => {
  const clients = [C('1', 'A'), C('2', 'B')];
  const letters = [L({ clientId: '1', type: 'facturation_electronique', sent: true, clientSigned: true })];
  const followups = [{ clientId: '1', diagnosticDone: true, paName: 'Septeo', paRegistered: false, softwareInPlace: true, opcoAccountOpened: true }];
  const rows = buildFeRegister({ clients, letters, followups });
  const s = summarizeFe(rows);
  assert.equal(s.clientSigned, 1); assert.equal(s.letterInProgress, 0); assert.equal(s.diagnosticDone, 1); assert.equal(s.paChosen, 1); assert.equal(s.paRegistered, 0); assert.equal(s.opcoOpened, 1);
  assert.equal(rows.filter(r => matchesFeFilter(r, 'no_diagnostic')).length, 1);
  assert.equal(rows.filter(r => matchesFeFilter(r, 'no_pa')).length, 1);
  assert.equal(rows.filter(r => matchesFeFilter(r, 'pa_to_register')).length, 1);
});

test('suivi FE : conversion base de données et dates automatiques, aucun mot de passe OPCO', () => {
  const db = feFollowupToDb({ diagnosticDone: true, opcoBudget: '2 500,5'.replace(' ', ''), paName: ' ', opcoName: 'AKTO' });
  assert.equal(db.diagnostic_done, true); assert.equal(db.opco_budget, 2500.5); assert.equal(db.pa_name, null); assert.equal(db.opco_name, 'AKTO');
  assert.deepEqual(applyFeToggle({}, 'paRegistered', true, '2026-11-17'), { paRegistered: true, paRegisteredAt: '2026-11-17' });
  assert.deepEqual(applyFeToggle({ diagnosticAt: '2026-01-01' }, 'diagnosticDone', false), { diagnosticDone: false, diagnosticAt: '' });
  const sql = read('supabase/migrations/20261228_pilotage_administration_fe_followup.sql');
  assert.doesNotMatch(sql, /^\s*(mdp|password|identifiant)\w*\s/im);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /unique \(portefeuille_id, client_id\)/);
});

test('FE : les indicateurs ouvrent les listes exactes et les plateformes multiples sont conservées', () => {
  const clients = [C('1', 'A'), C('2', 'B'), C('3', 'C'), C('4', 'D'), C('5', 'E')];
  const followups = [
    { clientId: '1', paChosenByClient: true, platforms: [{ name: 'PA Alpha', usage: 'reception' }], directoryStatus: 'active', scopeStatus: 'concerned' },
    { clientId: '2', paName: 'PA Beta', directoryStatus: 'absent', scopeStatus: 'not_concerned' },
    { clientId: '3', directoryStatus: 'not_checked', scopeStatus: 'concerned' },
    { clientId: '5', directoryStatus: 'future', scopeStatus: 'concerned' },
  ];
  const rows = buildFeRegister({ clients, letters: [], followups });
  const summary = summarizeFe(rows);
  assert.equal(rows.filter(r => matchesFeFilter(r, 'remaining_client')).length, summary.remaining);
  assert.equal(rows.filter(r => matchesFeFilter(r, 'directory_to_verify')).length, summary.directoryToVerify);
  assert.equal(summary.directoryToVerify, 2);
  assert.equal(hasPa(rows[0].followup), true);
  const db = feFollowupToDb({ platforms: [{ name: 'PA Alpha', usage: 'reception' }, { name: 'PA Beta', usage: 'emission' }], scopeStatus: 'concerned', scopeReason: 'Assujetti TVA' });
  assert.equal(db.pa_platforms.length, 2);
  assert.equal(db.fe_scope_status, 'concerned');
  assert.equal(normalizeFeRow({ client_id: '1', ...db }).platforms.length, 2);
});

test('lettres exceptionnelles : une ligne par lettre, plusieurs par dossier', () => {
  const clients = [C('1', 'A'), C('2', 'B')];
  const letters = [L({ clientId: '1', type: 'prestations_exceptionnelles', label: 'Cession' }), L({ clientId: '1', type: 'prestations_exceptionnelles', label: 'Filiale', sent: true, clientSigned: true, expertSigned: true }), L({ clientId: '2' })];
  const rows = buildExceptionalRows({ clients, letters });
  assert.equal(rows.length, 2);
  const s = summarizeExceptional(rows);
  assert.deepEqual([s.letters, s.clients, s.complete, s.open, s.toSend], [2, 1, 1, 1, 1]);
});

test('EBICS : couverture = au moins une banque active et validée, sinon motif / en cours / bloqué', () => {
  const clients = [C('1', 'A'), C('2', 'B'), C('3', 'C'), C('4', 'D')];
  const P = (client_id, bank, st, over = {}) => ({ id: `${client_id}${bank}`, client_id, category: 'ebics', ebics_bank_name: bank, ebics_bank_status: st, ebics_is_active: true, status: 'in_progress', ...over });
  const procedures = [P('1', 'LCL', 'validated'), P('1', 'CIC', 'in_progress'), P('2', 'Qonto', 'in_progress'), P('3', 'BNP', 'blocked'), P('4', 'CA', 'validated', { status: 'suspended' })];
  const rows = buildEbicsRegister({ clients, procedures, reasons: { 3: { reason: 'client_refusal' } } });
  const s = summarizeEbics(rows);
  assert.equal(s.covered, 1); assert.equal(s.uncovered, 2); assert.equal(s.clientRefusal, 1); assert.equal(s.inProgress, 1); assert.equal(s.blocked, 0); assert.equal(s.withoutReason, 2); assert.equal(s.pctCovered, 33.3);
  assert.equal(rows.filter(r => matchesEbicsFilter(r, 'no_reason')).length, 2);
  assert.equal(rows.find(r => r.key === '3').clientRefusal, true);
  assert.equal(rows.find(r => r.key === '4').covered, false); // procédure suspendue
  assert.equal(rows[0].banks.length, 2);
});

test('bandeaux des cadres', () => {
  const h = frameHeadlines({ ebics: { covered: 3, total: 4, pctCovered: 75, blocked: 1, withoutReason: 0 }, lm: { clientSigned: 2, total: 4, pctSigned: 50, notTracked: 1, toSend: 1 }, fe: { clientSigned: 0, total: 4, pctSigned: 0, notTracked: 4, toSend: 0 }, exceptional: { letters: 2, complete: 1, open: 1 } });
  assert.equal(h.ebics.main, '3/4'); assert.equal(h.ebics.alerts, 1); assert.equal(h.lm.alerts, 2); assert.equal(h.exceptional.main, '2');
});

test('CSV : BOM, guillemets, séparateur « ; » ou « , »', () => {
  const rows = parseCsv('\uFEFFclient;siret;commentaire\r\n"A; B";123;"dit ""ok"""\r\nC;;\r\n');
  assert.deepEqual(rows, [{ client: 'A; B', siret: '123', commentaire: 'dit "ok"' }, { client: 'C', siret: '', commentaire: '' }]);
  assert.equal(parseCsv('client,siret\nZ,1')[0].siret, '1');
});

test('reprise : rapprochement par SIRET puis par nom, expert réputé signé sauf « attente cabinet »', () => {
  const clients = [C('1', 'Société Alpha', { siren: '123456789' }), C('2', 'Beta Bâtiment'), C('3', 'Doublon'), C('4', 'Doublon')];
  const rows = [
    { client: 'autre nom', siret: '12345678900011', envoyee: 'oui', signee_client: 'oui' },
    { client: 'BETA BATIMENT', signee_client: 'oui', attente_cabinet: 'oui' },
    { client: 'Doublon', envoyee: 'oui' }, { client: 'Inconnu' }, { client: 'beta batiment' },
  ];
  const plan = planLetterImport({ rows, clients, letters: [], type: 'comptabilite' });
  assert.equal(plan.create.length, 2); assert.equal(plan.unmatched.length, 2); assert.equal(plan.duplicates, 1);
  assert.deepEqual([plan.create[0].sent, plan.create[0].clientSigned, plan.create[0].expertSigned], [true, true, true]);
  assert.deepEqual([plan.create[1].sent, plan.create[1].clientSigned, plan.create[1].expertSigned], [true, true, false]); // signée client ⇒ envoyée
  const again = planLetterImport({ rows: [rows[0]], clients, letters: [L({ id: 'existing-1', clientId: '1', sent: false })], type: 'comptabilite' });
  assert.equal(again.create.length, 0);
  assert.equal(again.update.length, 1);
  assert.equal(again.update[0].letter.id, 'existing-1');
  assert.equal(again.update[0].patch.sent, true); // réimport : mise à jour de la lettre existante, pas de doublon
});

test('reprise : cellule vide dans « Lettre envoyée ? » reste à vérifier, pas à envoyer', () => {
  const clients = [C('1', 'Cheikh — société A'), C('2', 'Cheikh — société B'), C('3', 'Cheikh — société C')];
  const rows = [
    { client: 'Cheikh — société A', envoyee: 'Non' },
    { client: 'Cheikh — société B', envoyee: '' },
    { client: 'Cheikh — société C', envoyee: '', date_envoi: '12/11/2026' },
  ];
  const plan = planLetterImport({ rows, clients, letters: [], type: 'comptabilite' });
  assert.deepEqual(plan.create.map(x => x.sent), [false, null, true]);
  const register = buildLetterRegister({ clients, letters: plan.create.map((x, i) => ({ ...x, clientId: x.client.id, type: 'comptabilite', id: String(i) })), type: 'comptabilite' });
  const summary = summarizeRegister(register);
  assert.equal(summary.toSend, 1);
  assert.equal(summary.notSpecified, 1);
  assert.equal(register.filter(r => matchesLetterFilter(r, 'not_specified')).length, 1);
});

test('reprise FE : champs de suivi convertis, plateforme « / » ignorée', () => {
  const f = followupFromImport({ diagnostic: 'oui', logiciel: 'non', pa: '/', inscription_pa: 'oui', opco: 'AKTO', budget_opco: '2000', effectif: '3' });
  assert.equal(f.diagnosticDone, true); assert.equal(f.softwareInPlace, false); assert.equal('paName' in f, false); assert.equal(f.opcoName, 'AKTO');
});

test('la passerelle Administration est branchée dans la navigation', () => {
  const app = read('src/main.jsx');
  assert.match(app, /import AdministrationHubPage from '\.\/administration\/AdministrationHubPage'/);
  assert.match(app, /go\('admin-hub'\)/);
  assert.match(app, /active==='admin-hub'&&<AdministrationHubPage/);
  assert.match(app, /'admin-hub':'Outils administratifs'/);
  const page = read('src/administration/AdministrationHubPage.jsx');
  for (const t of ['EbicsFrame', 'kind="lm"', 'kind="fe"', 'ExceptionalFrame']) assert.ok(page.includes(t), t);
});

test('les CSV générés depuis les Excel sont lisibles par l’import', { skip: !fs.existsSync('/mnt/user-data/outputs/reprise-excel') }, () => {
  const fe = parseCsv(read('/mnt/user-data/outputs/reprise-excel/import-lm-facturation-electronique.csv'));
  assert.ok(fe.length > 500 && 'diagnostic' in fe[0] && 'siret' in fe[0]);
  const lm = parseCsv(read('/mnt/user-data/outputs/reprise-excel/import-lm-comptabilite.csv'));
  assert.ok(lm.length > 500 && 'attente_cabinet' in lm[0]);
});

test('passerelles métiers : Lettres de mission et Gestion EBICS sont retirées, tout passe par Administration', () => {
  const app = read('src/main.jsx');
  for (const gone of [/go\('letters'\)/, /go\('ebics'\)/, /active==='letters'/, /active==='ebics'/, /Gestion EBICS<\/span>/, /Lettres de mission<\/span>/]) assert.doesNotMatch(app, gone);
  assert.match(app, /go\('admin-hub'\)/);
  const page = read('src/administration/AdministrationHubPage.jsx');
  for (const t of ['LetterDetail', 'removeLetter', 'deleteLetter', 'EbicsPage', 'Retirer la lettre du suivi']) assert.ok(page.includes(t), t);
});

test('facturation électronique : la plateforme agréée peut être choisie par le client', () => {
  const row = normalizeFeRow({ client_id: 1, pa_chosen_by_client: true, pa_name: '' });
  assert.equal(row.paChosenByClient, true);
  assert.equal(normalizeFeRow({ client_id: 1 }).paChosenByClient, false);
  assert.equal(feFollowupToDb({ paChosenByClient: true }).pa_chosen_by_client, true);
  assert.equal('pa_chosen_by_client' in feFollowupToDb({ paName: 'X' }), false);
  assert.equal(hasPa({ paName: '', paChosenByClient: true }), true);
  assert.equal(hasPa({ paName: '  ', paChosenByClient: false }), false);
});

test('une PA choisie par le client compte comme plateforme choisie et sort du filtre « à choisir »', () => {
  const clients = [C('1', 'A'), C('2', 'B'), C('3', 'C')];
  const followups = [{ clientId: '1', paChosenByClient: true, paName: '' }, { clientId: '2', paName: 'Septeo', paRegistered: true }];
  const rows = buildFeRegister({ clients, letters: [], followups });
  const s = summarizeFe(rows);
  assert.equal(s.paChosen, 2); assert.equal(s.paByClient, 1); assert.equal(s.paRegistered, 1);
  assert.deepEqual(rows.filter(r => matchesFeFilter(r, 'no_pa')).map(r => r.client.nom), ['C']);
  assert.deepEqual(rows.filter(r => matchesFeFilter(r, 'pa_client')).map(r => r.client.nom), ['A']);
  assert.deepEqual(rows.filter(r => matchesFeFilter(r, 'pa_to_register')).map(r => r.client.nom), ['A']);
  assert.ok(FE_FILTERS.some(f => f.id === 'pa_client'));
  assert.equal(rows.find(r => r.client.id === '1').state, 'complete');
  assert.equal(s.remaining, 2);
  assert.equal(s.letterInProgress, 0);
  assert.equal(s.complete, 1);
});

test('inscription à la PA : statut enregistrable indépendamment du nom, du choix client et de la validation', () => {
  assert.equal(validateFeFollowup({}, { paRegistered: true }), '');
  assert.equal(validateFeFollowup({}, { paRegistered: true, paChosenByClient: true }), '');
  assert.equal(validateFeFollowup({ paName: 'Septeo' }, { paRegistered: true }), '');
  assert.equal(validateFeFollowup({ paRegistered: true, paChosenByClient: true }, { paChosenByClient: false }), '');
  assert.equal(validateFeFollowup({}, { paChosenByClient: false }), '');
});

test('import CSV : colonne facultative pa_client', () => {
  assert.equal(followupFromImport({ pa_client: 'oui' }).paChosenByClient, true);
  assert.equal(followupFromImport({ pa_client: 'non' }).paChosenByClient, false);
  const plan = planLetterImport({ rows: [{ client: 'A', siret: '', pa_client: 'oui' }], clients: [C('1', 'A')], letters: [], type: 'facturation_electronique' });
  assert.equal(plan.create[0].followup.pa_client, 'oui');
});

test('migration 20261229 : colonne additive et contrainte PA assouplie', () => {
  const sql = read('supabase/migrations/20261229_pilotage_fe_pa_client_choice.sql');
  assert.match(sql, /add column if not exists pa_chosen_by_client boolean not null default false/);
  assert.match(sql, /drop constraint if exists pilotage_fe_followup_pa_registered_chk/);
  assert.match(sql, /not pa_registered or pa_chosen_by_client or/);
  assert.doesNotMatch(sql, /drop table|delete from|truncate/i);
  assert.match(read('src/administration/administrationApi.js'), /pa_chosen_by_client/);
});


test('migration FE annuaire : multi-plateformes, qualification, statuts AIFE et résultats réservés au serveur', () => {
  const sql = read('supabase/migrations/20270131_pilotage_fe_directory_multiplatform.sql');
  assert.match(sql, /pa_platforms jsonb/);
  assert.match(sql, /fe_scope_status text not null default 'to_qualify'/);
  assert.match(sql, /'active','future','absent','not_checked','error'/);
  assert.match(sql, /pilotage_fe_directory_checks/);
  assert.match(sql, /revoke insert, update, delete on public\.pilotage_fe_directory_checks from authenticated/);
  assert.match(sql, /revoke insert, update on public\.pilotage_fe_followup from authenticated/);
  assert.match(sql, /grant update \([\s\S]*fe_scope_status, fe_scope_reason/);
});

test('les filtres du suivi FE ne présentent aucun doublon', () => {
  const page = read('src/administration/AdministrationHubPage.jsx');
  assert.match(page, /!FE_FILTER_IDS\.has\(item\.id\)/);
});

test('interface FE : titre simplifié, indicateurs dédiés et aucune dépendance à la lettre', () => {
  const page = read('src/administration/AdministrationHubPage.jsx');
  assert.match(page, /isFe \? 'Facturation électronique'/);
  assert.match(page, /Signatures non requises — plateforme choisie par le client/);
  assert.match(page, /StateChip state="complete"/);
  const feColumns = page.split("const cols = isFe")[1].split(": [{ key: 'total'")[0];
  assert.doesNotMatch(feColumns, /label: '% signées'/);
  assert.doesNotMatch(feColumns, /label: 'Logiciel'/);
  assert.doesNotMatch(feColumns, /label: 'PA agréée'/);
  assert.match(page, /Plateforme choisie/);
  assert.doesNotMatch(page, /<th>Reste<\/th>/);
  assert.match(page, /adm-fe-kpis/);
  assert.match(page, /Lettre de mission non signée/);
  assert.match(page, /FE_FRAME_FILTERS/);
  assert.match(page, /<th>Signée client<\/th>/);
  assert.match(page, /<th>Annuaire<\/th>/);
  assert.doesNotMatch(page, /Inscription déclarée|Annuaire vérifié|Annuaire officiel/);
  assert.match(page, /filter: 'remaining_client'/);
  assert.match(page, /filter: 'directory_registered'/);
  assert.doesNotMatch(page, /filter: 'directory_to_verify'|filter: 'pa_registered'/);
  assert.doesNotMatch(page, /Annuaire : PA active|Annuaire : PA à venir|Annuaire : PA absente|Périmètre FE|scopeStatus|scopeReason|Code client|Équipe<input/);
  assert.doesNotMatch(page, /filter: 'directory_verified'|filter: 'directory_future'|filter: 'directory_not_registered'/);
});

test('export des lettres : catégories séparées et accès OPCO exclus', () => {
  const exporter = read('src/administration/engagementExcelExport.js');
  for (const name of ['Comptabilité', 'Facturation électronique', 'Lettres exceptionnelles', 'Autres lettres']) assert.ok(exporter.includes(name), name);
  assert.match(exporter, /Les identifiants et mots de passe OPCO ne sont pas stockés ni exportés/);
});


test('export FE : la plateforme choisie par le client est visible même sans nom de PA', () => {
  const exporter = read('src/administration/feExcelExport.js');
  assert.match(exporter, /const platformLabel = f =>/);
  assert.match(exporter, /f\?\.platforms/);
  assert.match(exporter, /IDENTIFIANT OPCO/);
  assert.match(exporter, /MDP OPCO/);
});

test('Annuaire : une seule case manuelle indépendante de la plateforme est persistée', () => {
  const db = feFollowupToDb({ directoryRegistered: true });
  assert.equal(db.directory_registered, true);
  assert.equal(feFollowupToDb({ directoryRegistered: false }).directory_registered, false);
  assert.equal(normalizeFeRow({ client_id: '1', directory_registered: true }).directoryRegistered, true);
  const page = read('src/administration/AdministrationHubPage.jsx');
  assert.match(page, /<th>Annuaire<\/th>/);
  assert.match(page, /directoryRegistered: e\.target\.checked/);
  assert.doesNotMatch(page, /Inscription déclarée|Annuaire vérifié|Annuaire officiel|Annuaire à vérifier/);
});
