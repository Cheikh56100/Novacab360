import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('Suivi Avis : ses règles d’en-tête ne grisent plus l’en-tête commun (texte blanc)', () => {
  const css = read('../../Novacab-suivi-avis-main/src/style.css');
  assert.match(css, /\.notice-app \.notice-top:not\(\.nova-suite-header\) \*\{color:var\(--text-2\)!important\}/);
  assert.match(css, /\.notice-app \.notice-top:not\(\.nova-suite-header\) button\{/);
  assert.doesNotMatch(css, /\.notice-app \.notice-top \*\{color/);
});

test('portail : le menu latéral est plus foncé et en gras, sans casser l’état replié', () => {
  const css = read('../src/styles.css');
  assert.match(css, /\.platform-sidebar \.platform-nav:not\(\.active\),\.platform-sidebar \.platform-family-nav\{color:#0F2F4F!important;font-weight:700\}/);
  const block = css.slice(css.lastIndexOf('/*', css.indexOf('0.8.187'))).replace(/\/\*.*?\*\//gs, '');
  // le font-size n'est posé que dans les états dépliés (jamais sur la règle de base, sinon les icônes replient mal)
  assert.doesNotMatch(block.split('.platform-sidebar.nav-expanded')[0], /font-size/);
});
