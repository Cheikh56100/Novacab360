import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../../..');
const timeCss = readFileSync(resolve(root, 'apps/novacab-temps/src/styles.css'), 'utf8');
const portalCss = readFileSync(resolve(root, 'apps/portal/src/styles.css'), 'utf8');
test('NOVACAB Temps: champs de saisie tactiles et focus clavier visibles', () => {
  assert.match(timeCss, /\.form-grid label input:focus/);
  assert.match(timeCss, /(?:height|min-height):44px/);
  assert.match(timeCss, /max-height:92dvh/);
});
test('NOVACAB Temps: formulaire mobile en panneau inférieur', () => {
  assert.match(timeCss, /@media\s*\(max-width:700px\)/);
  assert.match(timeCss, /align-items:end/);
  assert.match(timeCss, /grid-template-columns:1fr/);
});
test('Portail: invitation collaborateur structurée et responsive', () => {
  assert.match(portalCss, /0\.8\.85 — Administration/);
  assert.match(portalCss, /\.platform-invite-form\{display:grid/);
  assert.match(portalCss, /\.platform-invite-form \.platform-form-field input:focus/);
  assert.match(portalCss, /@media\(max-width:720px\)/);
});

test('OFX Bridge: contrôles clairs, focus turquoise et adaptation mobile', () => {
  const ofxCss = readFileSync(resolve(root, 'apps/portal/public/ofx-bridge/assets/index-c6jjqrph.css'), 'utf8');
  assert.match(ofxCss, /NOVACAB 0\.8\.85 — OFX Bridge/);
  assert.match(ofxCss, /background:#fff!important/);
  assert.match(ofxCss, /#168f96/);
  assert.match(ofxCss, /@media\(max-width:640px\)/);
});
