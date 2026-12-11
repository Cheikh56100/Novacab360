import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const cssPath = new URL('../src/novacab-visual-system.css', import.meta.url);
const css = readFileSync(cssPath, 'utf8');

test('le socle visuel partagé reprend les couleurs de NOVACAB Process', () => {
  assert.match(css, /--nc-brand-900:\s*#242b43/i);
  assert.match(css, /--nc-brand-700:\s*#3e4b74/i);
  assert.match(css, /--nc-canvas:\s*#f6f7f9/i);
});

test('Process et Compta chargent tous deux le socle visuel partagé', () => {
  for (const app of ['process', 'compta']) {
    const main = readFileSync(new URL(`../../../apps/${app}/src/main.jsx`, import.meta.url), 'utf8');
    assert.match(main, /novacab-visual-system\.css/);
  }
});


test('les cinq familles d’écrans sont couvertes par le socle partagé', () => {
  for (const selector of [
    '.sidebar', '.topbar', '.nav-item.selected',
    '.client-table-wrap', 'table thead th', '.client-detail-summary',
    'form label', '.stats-grid', '.stat-card',
    '.bilans-modal-backdrop', '.notification-popover', '.pops-panel'
  ]) assert.ok(css.includes(selector), `sélecteur absent : ${selector}`);
});

test('les règles responsive et impression sont définies', () => {
  assert.match(css, /@media \(max-width: 650px\)/);
  assert.match(css, /@media print/);
});
