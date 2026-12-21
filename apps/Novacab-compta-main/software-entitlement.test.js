import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const bridge = readFileSync(new URL('./novacabBridge.js', import.meta.url), 'utf8');
test('NOVACAB Compta vérifie la licence du cabinet avant de charger ses dossiers', () => {
  assert.match(bridge, /hasSoftwareAccess\(supabase, teamRow, 'novacab-compta'\)/);
  assert.ok(bridge.indexOf("hasSoftwareAccess(supabase, teamRow, 'novacab-compta')") < bridge.indexOf("\.from\('clients'\)"));
});
