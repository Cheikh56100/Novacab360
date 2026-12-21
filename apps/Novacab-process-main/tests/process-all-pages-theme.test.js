import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, '..');
const root = resolve(app, '../..');
const SHARED = ['novacab-app/base.css', 'novacab-app/design-system.css', 'novacab-app/brand.css', 'novacab-app/layout.css'];
const order = (src, list) => list.map(f => src.indexOf(`packages/ui/src/${f}';`));

test('Process charge le socle visuel de NOVACAB Compta, dans le même ordre que Compta', () => {
  const main = readFileSync(resolve(app, 'src/main.jsx'), 'utf8');
  const compta = readFileSync(resolve(root, 'apps/Novacab-compta-main/src/main.jsx'), 'utf8');
  for (const src of [main, compta]) {
    const pos = order(src, SHARED);
    assert.ok(pos.every(p => p > 0), 'socle partagé non importé');
    assert.deepEqual([...pos].sort((a, b) => a - b), pos, 'ordre différent de Compta');
  }
  // les règles propres aux modules Process se placent entre le socle et ses raffinements, comme les modules de Compta
  assert.ok(main.indexOf("import './styles.css';") > main.indexOf("novacab-app/base.css';"));
  assert.ok(main.indexOf("import './styles.css';") < main.indexOf("novacab-app/design-system.css';"));
});

test('les anciennes couches de rattrapage de Process sont supprimées', () => {
  const main = readFileSync(resolve(app, 'src/main.jsx'), 'utf8');
  for (const f of ['process-all-pages-compta.css', 'process-compta-reference.css', 'process-neutral-theme.css', 'planning-compta-alignment.css', 'layout-uniform.css']) {
    assert.equal(existsSync(resolve(app, 'src', f)), false, `${f} existe encore`);
    assert.ok(!main.includes(f), `${f} encore importé`);
  }
});
