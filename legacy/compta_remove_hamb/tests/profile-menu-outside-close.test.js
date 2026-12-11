import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('Le menu profil de Novacab Compta se ferme au clic extérieur et avec Échap', () => {
  assert.match(source, /profileMenuRef\s*=\s*useRef\(null\)/);
  assert.match(source, /profile-menu-wrap[^>]*ref=\{profileMenuRef\}/);
  assert.match(source, /document\.addEventListener\('pointerdown',\s*handlePointerDown\)/);
  assert.match(source, /!profileMenuRef\.current\?\.contains\(event\.target\)/);
  assert.match(source, /event\.key\s*===\s*'Escape'/);
});
