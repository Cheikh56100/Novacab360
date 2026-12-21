import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../src/billing/BillingPage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Identité de l’entreprise : le code APE / NAF est saisissable et alimente le pied des documents', () => {
  assert.match(page, /ape:'',vat_number:''/);
  assert.match(page, /field\('Code APE \/ NAF','ape'\)/);
  assert.match(page, /APE : \$\{esc\(company\.ape\|\|'—'\)\}/);
});

test('Facturation : le nom du cabinet de l’en-tête commun reste blanc', () => {
  assert.match(css, /\.fact-header:not\(\.nova-suite-header\) \.fact-header-actions span/);
  assert.doesNotMatch(css, /\.fact-shell \.fact-header-actions span\{color/);
});
