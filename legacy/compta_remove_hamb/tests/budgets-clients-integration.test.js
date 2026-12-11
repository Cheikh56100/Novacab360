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
