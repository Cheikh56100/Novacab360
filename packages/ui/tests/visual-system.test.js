import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../../../', import.meta.url).pathname;
const brand = readFileSync(join(root, 'packages/ui/src/novacab-original-brand.css'), 'utf8');

test('l’identité NOVACAB historique reste chargée sans être remplacée par un thème alternatif', () => {
  assert.match(brand, /--novacab-navy/);
  assert.match(brand, /--novacab-cyan/);
  assert.match(brand, /\.sidebar/);
});

test('chaque application charge les couches de marque et de formulaires partagées', () => {
  const apps = ['Novacab-process-main', 'Novacab-compta-main', 'portal', 'Novacab-suivi-avis-main', 'novacab-temps', 'novacab-facturation'];
  for (const app of apps) {
    const main = readFileSync(join(root, 'apps', app, 'src/main.jsx'), 'utf8');
    assert.match(main, /novacab-original-brand\.css/, `${app}: identité commune`);
    assert.match(main, /novacab-form-system\.css/, `${app}: formulaires communs`);
  }
});

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (['node_modules', 'dist', 'tests', 'ofx-bridge', 'data'].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (p.endsWith('.css')) yield p;
  }
}
function isBlue(hex) {
  let h = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return false;
  const s = d / (1 - Math.abs(2 * l - 1));
  let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = (hue * 60 + 360) % 360;
  if (!(hue >= 185 && hue <= 268 && s >= 0.12 && b >= r + 8)) return false;
  const accentFamily = hue >= 205 && hue <= 232 && s <= 0.5 && l >= 0.14;
  return !accentFamily;
}

test('la palette de l’archive ne reçoit pas de dérive chromatique involontaire', () => {
  const offenders = [];
  for (const dir of ['apps', 'packages']) {
    for (const file of walk(join(root, dir))) {
      if (file.includes('/compta_remove_hamb/')) continue;
      const css = readFileSync(file, 'utf8');
      for (const m of css.matchAll(/#([0-9a-fA-F]{6})(?![0-9a-zA-Z_-])/g)) if (isBlue(m[1])) offenders.push(`${file.replace(root, '')} ${m[0]}`);
    }
  }
  assert.deepEqual(offenders.slice(0, 10), []);
});
