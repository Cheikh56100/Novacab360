import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('PlanningPage fournit un export par défaut pour son import dans main.jsx', () => {
  const source = readFileSync(new URL('../src/PlanningPage.jsx', import.meta.url), 'utf8');
  assert.match(source, /export\s+default\s+PlanningPage\s*;/);
});
