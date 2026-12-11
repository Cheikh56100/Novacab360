import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const packageJson = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('la version affichée dans Novacab Compta correspond à la version du package', () => {
  assert.equal(packageJson.version, '0.6.157');
  assert.match(main, /NOVACAB · Version 0\.6\.157/);
  assert.match(main, /Novacab Compta <b>·<\/b> Version 0\.6\.157/);
});
