import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');
const styles = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const sharedBase = fs.readFileSync(new URL('../../../packages/ui/src/novacab-app/base.css', import.meta.url), 'utf8');

test('Budget uses a compact client table with expandable service details', () => {
  assert.match(page, /budget-compact-table/);
  assert.match(page, /setExpanded\(/);
  assert.match(page, /Paie HT \/ an/);
  assert.match(page, /Comptabilité HT \/ an/);
  assert.match(page, /Bilan \+ AG HT \/ an/);
});

test('Budget exposes CDM, billing mode and service filters', () => {
  assert.match(page, /Filtrer par CDM/);
  assert.match(page, /Filtrer par mode de facturation/);
  assert.match(page, /Filtrer par prestation/);
  assert.match(page, /Réinitialiser/);
});

test('Budget compact presentation follows Administration FE visual language', () => {
  assert.match(page, /administration\.css/);
  // en-tête et tableau compact : rendus par le socle partagé avec NOVACAB Compta
  assert.match(sharedBase, /\.budget-table-heading\{/);
  assert.match(sharedBase, /budget-compact-table/);
});
