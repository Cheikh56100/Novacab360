import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const panel = readFileSync(new URL('../src/strategic/BudgetDataPanel.jsx', import.meta.url), 'utf8');
const dashboard = readFileSync(new URL('../src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');

test('le rechargement du référentiel déclenche aussi la relecture des budgets partagés', () => {
  assert.match(panel, /\[portfolioId, workspace\?\.loadedAt, onRowsChange\]/);
  assert.match(dashboard, /Actualiser les budgets et clients/);
});
