import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
test('TaxPage passes its clients prop to the TVA matrix without out-of-scope operationalClients', () => {
  const start = source.indexOf('function TaxPage(');
  const end = source.indexOf('function ModulePage(', start);
  assert.ok(start >= 0 && end > start, 'TaxPage source range exists');
  const taxPage = source.slice(start, end);
  assert.match(taxPage, /VatMonthlyMatrix clients=\{clients\}/);
  assert.doesNotMatch(taxPage, /operationalClients/);
});
