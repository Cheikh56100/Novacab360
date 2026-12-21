import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');

test('la grille reconnaît les anciens libellés de régime TVA', () => {
  assert.match(source, /raw\.includes\('REEL NORMAL'\)/);
  assert.match(source, /raw\.includes\('REEL MENSUEL'\)/);
  assert.match(source, /raw\.includes\('REEL TRIMESTRIEL'\)/);
  assert.match(source, /raw\.includes\('REEL SIMPLIFIE'\)/);
  assert.match(source, /raw\.includes\('FRANCHISE'\)/);
  assert.match(source, /raw==='NON APPLICABLE'/);
});

test('la périodicité trimestrielle est déduite aussi du libellé historique du régime', () => {
  assert.match(source, /regimeSource\.includes\('trimestriel'\)/);
});

test('les alias TVA historiques du profil client sont lus', () => {
  assert.match(source, /raw\.vat_regime,raw\.vatRegime/);
  assert.match(source, /profileData\.legal\?\.vat_regime/);
});
