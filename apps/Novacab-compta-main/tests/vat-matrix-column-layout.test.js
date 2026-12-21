import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const main = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');
const css = fs.readFileSync(path.join(root, '../../packages/ui/src/novacab-app/base.css'), 'utf8');

test('le libellé de la troisième colonne est Exigible', () => {
  assert.match(main, />EXIGIBLE<\/span>/);
  assert.doesNotMatch(main, /JOUR DE DÉCLARATION/);
});

test('les colonnes Régime et Exigible ont des largeurs distinctes et leurs contrôles restent contenus', () => {
  assert.match(css, /nth-child\(2\)[\s\S]*?width: 13%; min-width: 142px/);
  assert.match(css, /nth-child\(3\)[\s\S]*?width: 8%; min-width: 88px/);
  assert.match(css, /\.vat-regime-cell select \{[\s\S]*?width: 100%;[\s\S]*?box-sizing: border-box/);
  assert.match(css, /\.vat-day-cell \{[\s\S]*?text-align: center/);
});
