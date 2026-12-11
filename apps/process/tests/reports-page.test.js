import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/procedures/ReportsPage.jsx', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/procedures/reports.css', import.meta.url), 'utf8');

test('la passerelle Rapports est retirée de la navigation principale', () => {
  assert.doesNotMatch(main, /active==='reports'&&<ReportsPage/);
  assert.doesNotMatch(main, /go\('reports'\)/);
  assert.doesNotMatch(main, /Rapports personnalisés/);
});

test('les trois modèles de rapports et les paramètres de période sont disponibles', () => {
  for (const value of ['cabinet', 'client', 'collaborateur', 'type="date"', 'Inclure le détail des procédures']) assert.ok(page.includes(value), value);
  assert.match(page, /Fiche de pilotage client/);
  assert.match(page, /Bilan collaborateur/);
});

test('les rapports comprennent des KPI, répartitions, détails et exports CSV/PDF', () => {
  for (const label of ['Taux de clôture', 'Délai moyen de clôture', 'Répartition par statut', 'Répartition par type', 'Détail des procédures']) assert.ok(page.includes(label), label);
  assert.match(page, /text\/csv;charset=utf-8/);
  assert.match(page, /window\.print\(\)/);
});

test('la lecture reste sous RLS et ne fait appel à aucune clé privilégiée', () => {
  assert.match(page, /from\('pilotage_procedures'\)\.select/);
  assert.match(page, /supabase\.rpc\('pilotage_list_portfolio_collaborators_v2'\)/);
  assert.doesNotMatch(page, /service_role|SUPABASE_SERVICE_ROLE/);
});

test('le rapport document est responsive et imprimable', () => {
  assert.match(css, /@media print/);
  assert.match(css, /@media\(max-width:600px\)/);
});

test('le rapport calcule la couverture sur les dossiers actifs par collaborateur et pour le cabinet', () => {
  assert.match(page, /Couverture des procédures sur les dossiers actifs/);
  assert.match(page, /Total du cabinet/);
  assert.match(page, /Détail par collaborateur/);
  assert.match(page, /buildComprehensiveReport/);
  assert.match(page, /report-collaborator-grid/);
  assert.match(page, /report-dossier-grid/);
  assert.match(page, /Analyse détaillée par collaborateur/);
  assert.match(page, /Répartition EBICS par banque/);
});

test('l’impression A4 utilise des cartes lisibles, empêche les chevauchements et masque les répartitions vides', () => {
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, ?1fr\)\) ?!important/);
  assert.match(css, /overflow-wrap: break-word !important/);
  assert.match(css, /break-inside: avoid !important/);
  assert.match(page, /if \(!rows\?\.length\) return null/);
});


test('les exports peuvent être limités à une procédure ou conserver le rapport général', () => {
  for (const value of ['general', 'ebics', 'box', 'facturation_electronique', 'lettres_mission', 'missions', 'reprises', 'fins_mission']) assert.ok(page.includes(value), value);
  assert.doesNotMatch(page, /<option value="lcbft"|<option value="maintien"/);
  assert.match(page, /Contenu de l’export PDF \/ CSV/);
  assert.match(page, /SpecializedReport/);
  assert.match(page, /Rapport dédié/);
  assert.match(page, /titleForScope/);
});

test('les exports spécialisés présentent des tableaux dédiés et une mise en page imprimable', () => {
  assert.match(page, /Détail des banques EBICS/);
  assert.match(page, /État par dossier actif/);
  assert.match(page, /Détail des activités/);
  assert.match(css, /report-specialized-export/);
  assert.match(css, /table-layout:fixed!important/);
});


test('les rapports de procédure ne réintroduisent pas le directeur de mission dans les affectations', () => {
  assert.doesNotMatch(page, /équipe dossier \(expert, directeur/);
  assert.match(page, /équipe dossier \(expert, chef de mission, collaborateur et assistant\)/);
});

test('les données LCB-FT et maintien sont masquées des rapports visibles et des exports', () => {
  assert.match(page, /HIDDEN_REPORT_KEYS = new Set\(\['lcbft', 'maintien'\]\)/);
  assert.match(page, /moduleStats\.filter\(item=>!HIDDEN_REPORT_KEYS\.has\(item.key\)\)/);
  assert.doesNotMatch(page, /<ReportGroup title="Statuts des dossiers LCB-FT"/);
  assert.doesNotMatch(page, /<ReportGroup title="Décisions de maintien"/);
  assert.doesNotMatch(page, /from\('lcbft_cases'\)|from\('lcbft_questionnaires'\)|from\('lcbft_diligences'\)|from\('pilotage_maintien_missions'\)/);
});
