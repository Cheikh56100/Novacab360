import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const bridge = readFileSync(new URL('../src/novacabBridge.js', import.meta.url), 'utf8');
test('NOVACAB Process vérifie la licence du cabinet avant de charger ses dossiers', () => {
  assert.match(bridge, /hasSoftwareAccess\(supabase, teamRow, 'novacab-process'\)/);
  assert.ok(bridge.indexOf("hasSoftwareAccess(supabase, teamRow, 'novacab-process')") < bridge.indexOf("\.from\('clients'\)"));
});
