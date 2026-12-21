import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('révision comptable : filtres et commentaires disposent de contrôles confortables', () => {
  const css = read('apps/Novacab-compta-main/src/revision/revision.css');
  assert.match(css, /\.rev-global-filters input[^\{]*\{[^}]*min-height:42px/s);
  assert.match(css, /\.rev-comment-thread textarea\{[^}]*min-height:88px/s);
  assert.match(css, /@media\(max-width:720px\)[\s\S]*\.rev-global-filters[^}]*grid-template-columns:1fr/);
});

test('fin de mission Compta : champs, focus clavier et actions mobiles sont améliorés', () => {
  const source = read('apps/Novacab-compta-main/src/closure/FinMissionPage.jsx');
  assert.match(source, /\.fm-field input,\.fm-field select,\.fm-field textarea\{[^}]*min-height:42px/s);
  assert.match(source, /\.fm-field input:focus-visible/);
  assert.match(source, /@media\(max-width:700px\)[\s\S]*\.fm-btn\{justify-content:center/);
});

test('reprise de dossier : contrôles et boutons restent accessibles sur mobile', () => {
  const source = read('apps/Novacab-compta-main/src/takeover/TakeoverPage.jsx');
  assert.match(source, /\.tk-field input,\.tk-field select,\.tk-field textarea\{[^}]*min-height:42px/s);
  assert.match(source, /\.tk-field input:focus-visible/);
  assert.match(source, /@media\(max-width:700px\)[\s\S]*\.tk-panel\{padding:14px\}/);
});

test('départ collaborateur : restitution et validation finale sont adaptées au tactile', () => {
  const source = read('apps/Novacab-process-main/src/closure/depart-collaborateur.css');
  assert.match(source, /\.dc-field input,\.dc-field select,\.dc-field textarea,\.dc-item select,\.dc-item input\{[^}]*min-height:42px/s);
  assert.match(source, /\.dc-field input:focus-visible/);
  assert.match(source, /@media\(max-width:760px\)[\s\S]*\.dc-actions\{display:grid/);
});
