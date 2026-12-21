import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

test('la famille Automatisation et ses logiciels en préparation sont réservés au Super Admin', () => {
  assert.match(source, /const visibleFamilies = families\.filter\(f => f\.id !== 'automation' \|\| superAdmin\)/);
  assert.match(source, /\{visibleFamilies\.map\(f=>/);
  assert.match(source, /id:'auto-saisie'.*available:false.*status:'En préparation'/);
  assert.match(source, /id:'revision'.*available:false.*status:'En préparation'/);
});
