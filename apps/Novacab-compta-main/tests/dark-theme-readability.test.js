import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../src/visual-dark-fixes.css', import.meta.url), 'utf8');
test('le mode sombre Compta garde des surfaces ardoise et des textes clairs sur les écrans signalés', () => {
  for (const selector of ['.doc-page', '.adm-hub', '.cc-page-shell', '.ldm-editor', '.fm-page', '.tk-page']) assert.ok(css.includes(selector), selector);
  assert.match(css, /background:\s*#282622/);
  assert.match(css, /color:\s*#f6f4f2/);
  assert.match(css, /background:\s*#1f1e1b/);
});
