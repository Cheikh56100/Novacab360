import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const shared = readFileSync(new URL('../src/novacab-visual-system.css', import.meta.url), 'utf8');
const portal = readFileSync(new URL('../../../apps/portal/src/styles.css', import.meta.url), 'utf8');

test('la navigation Process et Compta conserve le menu navy et la sélection cyan', () => {
  assert.match(shared, /\.sidebar\s*\{[^}]*linear-gradient\(180deg,var\(--nc-sidebar-start\)/s);
  assert.match(shared, /\.sidebar \.nav-item\.selected[^}]*linear-gradient\(90deg,var\(--nc-sidebar-active-start\)/s);
  assert.match(shared, /--nc-sidebar-start:\s*#061a36/i);
  assert.match(shared, /--nc-sidebar-active-end:\s*#06a9ef/i);
});

test('le portail possède une bannière navy, des cartes lisibles et un état verrouillé explicite', () => {
  assert.match(portal, /\.welcome-block\s*\{[^}]*linear-gradient\(112deg,#061a36/s);
  assert.match(portal, /\.module-card\s*\{/);
  assert.match(portal, /\.module-disabled\s*\{[^}]*opacity:1/s);
  assert.match(portal, /\.module-footer\s*\{[^}]*#087fc2/s);
});
