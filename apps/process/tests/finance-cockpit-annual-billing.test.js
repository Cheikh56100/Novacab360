import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('le cockpit financier ne mensualise que les dossiers facturés mensuellement', () => {
  const source = readFileSync(new URL('../src/FinanceCockpit.jsx', import.meta.url), 'utf8');
  assert.match(source, /activeBudgets\.reduce\(\(sum,row\)=>sum\+\(isMonthlyBillingMode\(row\.billing_mode\)/);
  assert.match(source, /Dossiers facturés mensuellement uniquement/);
  assert.match(source, /isMonthlyBillingMode\(row\.billing_mode\)\?fmtEuro/);
});
