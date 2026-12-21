import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('le portail ouvre Suivi Avis comme logiciel indépendant et ne propose plus Suivi AGO', () => {
  const app = read('../src/App.jsx');
  assert.doesNotMatch(app, /suivi-ago|Suivi AGO|suiviAgo/);
  assert.match(app, /href: '\/suivi-avis\//);
  assert.match(app, /Logiciel indépendant/);
});

test('Compta porte le Suivi AGO dans Juridique et conserve les demandes juridiques', () => {
  const app = read('../../Novacab-compta-main/src/main.jsx');
  const legal = read('../../Novacab-compta-main/src/LegalHubPage.jsx');
  assert.match(legal, /import AgeAgoPage from '\.\/ageAgo\/AgeAgoPage'/);
  assert.match(legal, /\['ageago','Suivi AGO'\]/);
  assert.match(legal, /<AgeAgoPage workspace=/);
  assert.match(legal, /Demandes juridiques/);
  assert.doesNotMatch(app, /\/suivi-ago\//);
});

test('Process redirige l’ancienne route AGO vers Compta > Juridique', () => {
  const app = read('../../Novacab-process-main/src/main.jsx');
  assert.match(app, /window\.location\.assign\('\/compta\/#\/legal'\)/);
  assert.doesNotMatch(app, /\/suivi-ago\//);
  assert.doesNotMatch(app, /<AgeAgoPage workspace=/);
});

test('Suivi Avis utilise le moteur métier et la RPC sécurisée existante', () => {
  const app = read('../../Novacab-suivi-avis-main/src/main.jsx');
  assert.match(app, /pilotage_import_tax_notices/);
  assert.match(app, /novacab_tax_notice_imports/);
  assert.match(app, /novacab_tax_notice_records/);
  assert.doesNotMatch(app, /suivi_avis_imports/);
});

test('la checklist CFE de Compta ne contient plus le suivi de réception ou d’archivage des avis', () => {
  const checklist = read('../../Novacab-compta-main/tax/TaxChecklistPage.jsx');
  assert.doesNotMatch(checklist, /Récupérer et contrôler l’avis de CFE|Archiver l’avis/);
});


test('Gestion documentaire expose les ressources internes et les comptes rendus du cabinet', () => {
  const app = read('../src/App.jsx');
  const access = read('../src/access.js');
  assert.match(app, /novacab_cabinet_resources/);
  assert.match(app, /novacab_cabinet_meetings/);
  assert.match(app, /Ressources du cabinet/);
  assert.match(app, /Comptes rendus des réunions/);
  assert.match(app, /createSignedUrl/);
  assert.match(access, /paperasse: isActiveMember/);
});

test('les comptes rendus de réunions sont gérés comme des PDF, sans éditeur de texte', () => {
  const app = read('../src/App.jsx');
  const start = app.indexOf("function CabinetResourcesPage(");
  const page = app.slice(start);
  assert.match(page, /uploadMeetingPdf/);
  assert.match(page, /novacab-cabinet-resources/);
  assert.match(page, /Ajouter un compte rendu PDF/);
  assert.match(page, /accept="application\/pdf,\.pdf"/);
  assert.doesNotMatch(page, /Résumé des échanges|Décisions prises|Actions à suivre|function saveMeeting/);
  assert.doesNotMatch(page, /function editMeeting/);
});

test('les comptes rendus PDF sont recherchables et classés par thème', () => {
  const app = read('../src/App.jsx');
  assert.match(app, /meetingCategories/);
  assert.match(app, /meetingSearch/);
  assert.match(app, /meetingCategory/);
  assert.match(app, /category:form\.category/);
});

test('NOVACAB Temps est présenté comme une application indépendante du portail', () => {
  const app = read('../src/App.jsx');
  assert.match(app, /title: 'NOVACAB Temps'/);
  assert.match(app, /href: '\/temps\//);
  assert.match(app, /NOVACAB Facturation/);
});

test('le portail charge les couches officielles de marque et de formulaires', () => {
  const main = read('../src/main.jsx');
  const brand = read('../../../packages/ui/src/novacab-original-brand.css');
  const forms = read('../../../packages/ui/src/novacab-form-system.css');
  assert.match(main, /novacab-original-brand\.css/);
  assert.match(main, /novacab-form-system\.css/);
  assert.match(brand, /--novacab-navy:/);
  assert.match(brand, /--novacab-cyan:/);
  assert.match(forms, /--nc-form-control-height:\s*42px/);
});

test('NOVACAB Facturation est une application dédiée branchée sur les écrans métier existants', () => {
  const app = read('../../novacab-facturation/src/App.jsx');
  const page = read('../../Novacab-process-main/src/billing/BillingPage.jsx');
  const collections = read('../../Novacab-process-main/src/billing/CollectionsPage.jsx');
  const build = read('../../../scripts/build-unified.mjs');
  assert.match(app, /loadFacturationReferenceData\(session\.user\.id\)/);
  assert.match(app, /BillingPage workspace=\{workspace\}/);
  assert.match(app, /CollectionsPage workspace=\{workspace\}/);
  assert.match(page, /pilotage_invoices/);
  assert.match(page, /Émettre la facture/);
  assert.match(collections, /pilotage_register_receipt|pilotage_register/);
  assert.match(build, /build\('novacab-facturation', '\/facturation\/'\)/);
});

test('les applications métier chargent les couches officielles de marque et de formulaires', () => {
  for (const file of ['../../Novacab-process-main/src/main.jsx','../../Novacab-compta-main/src/main.jsx','../../Novacab-suivi-avis-main/src/main.jsx','../../novacab-temps/src/main.jsx','../../novacab-facturation/src/main.jsx']) {
    const main = read(file);
    assert.match(main, /novacab-original-brand\.css/, file);
    assert.match(main, /novacab-form-system\.css/, file);
  }
});

test('NOVACAB Entrée en mission est exposé comme application indépendante dans le portail', () => {
  const app = read('../src/App.jsx');
  const shell = read('../../../packages/ui/src/novacab-shell.js');
  const build = read('../../../scripts/build-unified.mjs');
  const vite = read('../vite.config.js');
  assert.doesNotMatch(vite, /entree-mission/);
  assert.doesNotMatch(app, /novacab-entree-mission|\/entree-mission\//);
  assert.doesNotMatch(shell, /entree-mission/);
  assert.doesNotMatch(build, /novacab-entree-mission|\/entree-mission\//);
});
