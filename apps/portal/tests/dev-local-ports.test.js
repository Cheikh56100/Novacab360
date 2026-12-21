import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const proxy = readFileSync(resolve(root, 'apps/portal/vite.config.js'), 'utf8');
const expected = [
  ['apps/Novacab-compta-main/vite.config.js', 5173, '/compta'],
  ['apps/Novacab-process-main/vite.config.js', 5174, '/process'],
  ['apps/Novacab-suivi-avis-main/vite.config.js', 5177, '/suivi-avis'],
  ['apps/novacab-temps/vite.config.js', 5179, '/temps'],
  ['apps/novacab-facturation/vite.config.js', 5180, '/facturation'],
];

test('les ports des applications correspondent aux proxys du portail', () => {
  for (const [file, port, route] of expected) {
    const config = readFileSync(resolve(root, file), 'utf8');
    assert.ok(config.includes('port: ' + port), file + ' doit écouter sur ' + port);
    assert.ok(config.includes('strictPort: true'), file + ' doit refuser un port différent');
    assert.ok(proxy.includes("'" + route + "': appProxy(" + port + ")"),
      route + ' doit proxyfier vers ' + port);
  }
  assert.ok(proxy.includes('port: 5175'));
  assert.ok(proxy.includes('strictPort: true'));
});
