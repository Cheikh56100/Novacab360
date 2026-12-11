import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('.');
const main = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');
const page = fs.readFileSync(path.join(root, 'src/strategic/StrategicDashboard.jsx'), 'utf8');
test('module Budget raccordé à la navigation Novacab Process', () => {
  assert.match(main, /import StrategicDashboard from '\.\/strategic\/StrategicDashboard'/);
  assert.match(main, /active==='strategic'&&<StrategicDashboard workspace=\{displayWorkspace\}/);
  assert.match(main, /onClick=\{\(\)=>go\('strategic'\)\}/);
  assert.match(main, /<span>Budget<\/span>/);
  assert.match(main, /strategic:'Budget'/);
  assert.match(page, /<h1><Wallet size=\{27\}\/> Budget<\/h1>/);
});
test('comparatif : tous les clients Novacab constituent la base, y compris sans budget', () => {
  assert.match(page, /const allClients = workspace\?\.clients \|\| \[\]/);
  assert.match(page, /allClients\.filter\(client => !isExcludedFromCabinetBudget\(client\)\)/);
  assert.match(page, /clients\.map\(client =>/);
  assert.match(page, /budgetsByClient\.get\(String\(client\.id\)\)/);
  assert.match(page, /À renseigner/);
  assert.match(page, /dossiers inactifs sont affichés à part/);
  assert.match(page, /Budgets des dossiers inactifs/);
  assert.match(page, /inactiveComparison/);
  assert.match(page, /BUDGET ANNUEL HT/);
  assert.match(page, /BUDGET ANNUEL TTC/);
  assert.match(page, /Périodicité de facturation/);
  assert.match(page, /billing_mode: mode, invoice_count: invoiceCount/);
  assert.match(page, /mode === 'Mensuel' \? 12 : 1/);
  assert.match(page, /excludedClientIds=\{excludedClientIds\}/);
});

test('aide de périodicité courte pour rester dans la carte', () => {
  assert.match(page, /Mensuel : 12\/an · Annuel : 1\/an\. Prix annuel conservé\./);
});

test('la fiche client affiche les budgets rattachés dans Finances', () => {
  const profile = fs.readFileSync(path.join(root, 'src/clients/ClientProfilePage.jsx'), 'utf8');
  assert.match(profile, /process_client_budgets/);
  assert.match(profile, /ClientBudgetSection rows=\{clientBudgets\}/);
  assert.match(profile, /Budgets du dossier/);
  assert.match(profile, /tab==='finance'/);
});

test('les affectations CDM et collaborateur viennent de la fiche client Novacab, pas des valeurs Excel du budget', () => {
  assert.match(page, /const cdmOf = client => String\(client\?\.chefMissionName/);
  assert.doesNotMatch(page, /directeurMissionName/);
  assert.doesNotMatch(page.match(/const cdmOf = client =>[^;]+;/)?.[0] || '', /responsableName/);
  assert.match(page, /const collaboratorOf = client => String\(client\?\.responsableName/);
  assert.match(page, /<th>COLLABORATEUR<\/th>/);
  assert.match(page, /<td>\{cdmOf\(client\)\}<\/td><td>\{collaboratorOf\(client\)\}<\/td>/);
  assert.doesNotMatch(page, /<td>\{budget\?\.cdm/);
  assert.match(page, /cdm: cdmOf\(client\) === 'Non attribué' \? null : cdmOf\(client\)/);
});

test('la création d’un budget vide peut être annulée sans toucher au dossier Novacab', () => {
  assert.match(page, /const isEmptyBudget = budget =>/);
  assert.match(page, /const cancelBudgetCreation = async budget =>/);
  assert.match(page, /Seule la ligne de budget vide sera supprimée/);
  assert.match(page, /from\('process_client_budgets'\)\.delete\(\)\.eq\('id', budget\.id\)/);
  assert.match(page, /Annuler la création du budget/);
  assert.match(page, /setBudgetRows\(rows => rows\.filter\(row => String\(row\.id\) !== String\(budget\.id\)\)\)/);
});
