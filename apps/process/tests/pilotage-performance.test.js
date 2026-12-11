import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/strategic/PilotagePerformancePage.jsx', import.meta.url), 'utf8');
const closure = fs.readFileSync(new URL('../src/closure/FinMissionPage.jsx', import.meta.url), 'utf8');
const closureVocabulary = fs.readFileSync(new URL('../../../packages/workflows/src/missionClosure.js', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../supabase/migrations/20261122_pilotage_performance_action_plans.sql', import.meta.url), 'utf8');

test('Pilotage & Performance est accessible depuis la navigation et son écran est raccordé', () => {
  assert.match(main, /go\('performance'\)/);
  assert.match(main, /active==='performance'&&<PilotagePerformancePage/);
  assert.match(main, /performance:'Pilotage & Performance'/);
  assert.match(main, /active!=='performance'/);
});

test('le cockpit agrège les sorties Novacab, les fins de mission et les budgets', () => {
  assert.match(page, /dateSortie/);
  assert.match(page, /pilotage_fins_mission/);
  assert.match(page, /process_client_budgets/);
  assert.match(page, /Motif à renseigner/);
  assert.match(page, /Analyse CDM/);
});

test('les plans d’action sont personnalisables et affectables', () => {
  for (const field of ['assigned_to', 'due_at', 'priority', 'status', 'description']) assert.ok(page.includes(field));
  assert.match(page, /Modifier l’action/);
  assert.match(page, /Nouvelle action/);
});

test('les catégories de départ sont saisies dans la fiche fin de mission', () => {
  assert.match(closure, /departure_category/);
  assert.match(closureVocabulary, /Insatisfaction client/);
  assert.match(closureVocabulary, /Initiative cabinet/);
  assert.match(closureVocabulary, /Liquidation judiciaire/);
  assert.match(closureVocabulary, /Liquidation amiable/);
});

test('les plans d’action et leur journal sont protégés par RLS', () => {
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /pilotage_action_plans_select/);
  assert.match(migration, /pilotage_action_plans_update/);
  assert.match(migration, /pilotage_action_events/);
  assert.doesNotMatch(migration, /service_role/i);
});


test('l’interface expose les vues métier et les exports ciblés', () => {
  for (const label of ['Vue générale','Synthèse clients','Analyse CDM','Collaborateurs','Plans d’action']) assert.ok(page.includes(label));
  assert.doesNotMatch(page, /\['risks','Risques clients'\]/);
  assert.doesNotMatch(page, /activeTab==='risks'/);
  assert.match(page, /pp-client-risk-summary/);
  assert.match(page, /pp-synthesis-risk-overview/);
  assert.match(page, /buildClientRiskRows/);
  assert.match(page, /exportScope==='cdm'/);
  assert.match(page, /exportScope==='collaborateur'/);
  assert.match(page, /downloadExcel/);
  assert.match(page, /printPdf/);
  assert.match(page, /application\/vnd\.ms-excel/);
  assert.match(page, /window\.print/);
});


test('les indicateurs de la Synthèse clients sont cliquables et filtrent la liste', () => {
  for (const filter of ['critical','watch','deteriorating','incomplete','good','evaluated']) {
    assert.match(page, new RegExp(`synthesisFilter==='${filter}'`));
  }
  assert.match(page, /pp-kpi-button/);
  assert.match(page, /filteredSynthesisClients\.map/);
  assert.match(page, /Réinitialiser/);
  assert.match(page, /Afficher tous les dossiers/);
  assert.match(page, /type=\"search\"/);
});
