import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');

test('les trois indicateurs de bilan ouvrent le portefeuille avec leur filtre d’exercice', () => {
  assert.ok(page.includes("setFilter('year-done')"));
  assert.ok(page.includes("setFilter('year-pending')"));
  assert.ok(page.includes("setFilter('year-unknown')"));
  assert.match(page, /setTab\('dossiers'\)/);
});

test('le filtre de dossiers distingue sortis, à sortir et à confirmer pour l’exercice sélectionné', () => {
  assert.match(page, /bilan_sorti===true/);
  assert.match(page, /bilan_sorti===false/);
  assert.match(page, /bilan_sorti==null/);
});
