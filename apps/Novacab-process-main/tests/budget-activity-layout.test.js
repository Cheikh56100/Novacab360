import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
test('budget par activité utilise une table à largeur fixe avec colonnes définies', () => {
  const jsx = fs.readFileSync(path.join(root, 'src/strategic/StrategicDashboard.jsx'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'src/strategic/indicators.css'), 'utf8');
  assert.match(jsx, /budget-activity-table[^>]*>[\s\S]*?<colgroup>[\s\S]*?activity-col-name/);
  assert.match(css, /budget-detail-table\.budget-activity-table[^}]*table-layout:fixed/);
  assert.match(css, /activity-col-name\{width:34%/);
  assert.match(css, /overflow-x:hidden/);
});
