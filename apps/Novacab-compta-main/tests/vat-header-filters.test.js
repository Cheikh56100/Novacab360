import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');
const styles = fs.readFileSync(path.join(root, '../../packages/ui/src/novacab-app/base.css'), 'utf8');

test('les filtres TVA sont intégrés aux en-têtes du tableau', () => {
  assert.match(source, /className="vat-header-filter"/);
  assert.match(source, /EXIGIBLE/);
  assert.doesNotMatch(source, /<div className="vat-compact-filters">/);
});

test('le filtre régime propose CA3 mensuelle, CA3 trimestrielle, CA12 et franchise non soumis', () => {
  for (const label of ['CA3 mensuelle', 'CA3 trimestrielle', 'CA12', 'Franchise en base', 'Non soumis à la TVA']) {
    assert.ok(source.includes(label), `Option absente : ${label}`);
  }
  assert.match(source, /FRANCHISE-NON SOUMIS/);
});

test('les filtres régime et jour sont cumulables', () => {
  assert.match(source, /clientRows\.filter\(x=>regimeMatches\(x\)&&\(dayFilter==='all'\|\|Number\(x\.day\)===Number\(dayFilter\)\)\)/);
});

test('les menus de filtre disposent d’un habillage intégré aux en-têtes', () => {
  assert.match(styles, /vat-header-filter/);
  assert.match(styles, /vat-filter-active-dot/);
});
