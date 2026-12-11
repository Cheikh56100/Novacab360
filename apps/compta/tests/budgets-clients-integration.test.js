import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const budget = readFileSync(new URL('../src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');

test('Novacab Compta utilise le même tableau budgétaire stratégique que Novacab Process', () => {
  assert.match(app, /import StrategicDashboard from '\.\/strategic\/StrategicDashboard'/);
  assert.match(app, /activeTab==='budgets'\?\(processWorkspace\?<StrategicDashboard workspace=\{processWorkspace \? \{\.\.\.processWorkspace, clients: filterOperationalNovacabClients\(processWorkspace\.clients\|\|\[\]\)\} : processWorkspace\} onRefresh=\{onRefresh\} loading=\{processWorkspaceLoading\}\/>/);
  assert.match(budget, /Tableau des budgets/);
  assert.match(budget, /Exports/);
  assert.match(budget, /Indicateurs/);
});

test('les trois onglets du tableau budgétaire sont de vrais boutons interactifs', () => {
  assert.match(budget, /onClick=\{\(\)=>setActiveTab\('tableau'\)\}/);
  assert.match(budget, /onClick=\{\(\)=>setActiveTab\('exports'\)\}/);
  assert.match(budget, /onClick=\{\(\)=>setActiveTab\('indicateurs'\)\}/);
});


test('la saisie Compta exige un mode explicite et ne crée pas de totaux mensuels pour un dossier annuel', () => {
  const editor = readFileSync(new URL('../budgets/BudgetsClientsPage.jsx', import.meta.url), 'utf8');
  assert.match(editor, /billing_mode:''/);
  assert.match(editor, /Choisissez le mode de facturation mensuel ou annuel/);
  assert.match(editor, /monthlyBilling\?totalAccounting:null/);
  assert.match(editor, /monthlyBilling\?totalMonthly:null/);
  assert.match(editor, /form\.billing_mode==='Mensuel'\?euro\(computed\.total_monthly_ht\):'—'/);
});
