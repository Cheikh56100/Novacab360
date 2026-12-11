import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
test('la navigation latérale peut défiler sur toute sa hauteur', () => {
  assert.match(css, /\.sidebar\{[^}]*overflow-y:auto/);
  assert.match(css, /\.sidebar>nav\{min-height:max-content\}/);
  assert.match(css, /\.sidebar-bottom\{[^}]*position:sticky/);
});
