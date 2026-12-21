import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const ofx = path.join(root, 'public', 'ofx-bridge');

test('OFX Bridge static app and local parsing engine are packaged under the portal', () => {
  for (const file of ['index.html', 'engine.py', 'parserworker.js', 'assets/index-b17vcjjc.js', 'assets/index-c6jjqrph.css', 'assets/pdf.worker.min-idqqprd3.mjs', 'access-guard.js']) {
    assert.equal(existsSync(path.join(ofx, file)), true, `missing ${file}`);
  }
});

test('OFX Bridge worker and PDF assets use the isolated /ofx-bridge/ path', () => {
  const html = readFileSync(path.join(ofx, 'index.html'), 'utf8');
  const worker = readFileSync(path.join(ofx, 'parserworker.js'), 'utf8');
  const bundle = readFileSync(path.join(ofx, 'assets', 'index-b17vcjjc.js'), 'utf8');
  assert.match(html, /\/ofx-bridge\/assets\/index-/);
  assert.match(worker, /fetch\('\/ofx-bridge\/engine\.py'\)/);
  assert.match(bundle, /new Worker\("\/ofx-bridge\/parserworker\.js"\)/);
  assert.match(bundle, /\/ofx-bridge\/assets\/pdf\.worker/);
});

test('OFX Bridge is guarded by the central NOVACAB session and software entitlements', () => {
  const html = readFileSync(path.join(ofx, 'index.html'), 'utf8');
  const guard = readFileSync(path.join(ofx, 'access-guard.js'), 'utf8');
  assert.match(html, /access-guard\.js/);
  assert.doesNotMatch(html, /<script[^>]+type=\"module\"[^>]+index-b17vcjjc\.js/);
  assert.match(guard, /auth\/v1\/user/);
  assert.match(guard, /app\.src = '\/ofx-bridge\/assets\/index-b17vcjjc\.js'/);
  assert.match(guard, /document\.body\.appendChild\(app\)/);
  assert.match(guard, /novacab_cabinet_software_access/);
  assert.match(guard, /novacab_team_software_access/);
  assert.match(guard, /lifecycle_status/);
  assert.match(guard, /launch_path/);
  assert.match(guard, /launchPath\.startsWith\('\/'\)/);
  assert.match(guard, /launchPath\.startsWith\('\/\/'\)/);
});
