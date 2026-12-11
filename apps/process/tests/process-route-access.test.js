import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveProcessRoute, isProcessRouteHidden } from '../src/processRouteAccess.js';

const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('les anciennes routes masquées sont bloquées même par URL directe', () => {
  for (const route of ['billing', 'collections', 'lcbft', 'maintien']) {
    assert.equal(resolveProcessRoute(route), 'overview');
    assert.equal(isProcessRouteHidden(route), true);
  }
});

test('les routes métier autorisées restent inchangées', () => {
  for (const route of ['clients', 'strategic', 'calendar', 'bilan', 'admin-hub']) {
    assert.equal(resolveProcessRoute(route), route);
  }
});

test('la route Plateforme exige une vérification du statut propriétaire', () => {
  assert.equal(resolveProcessRoute('platform'), 'platform');
  assert.equal(resolveProcessRoute('platform', { platformOwnerReady: true, platformOwner: false }), 'overview');
  assert.equal(resolveProcessRoute('platform', { platformOwnerReady: true, platformOwner: true }), 'platform');
});

test('le garde de route est appliqué à l’initialisation et à l’historique navigateur', () => {
  assert.match(main, /resolveProcessRoute\(route/);
  assert.match(main, /const safeRoute = resolveProcessRoute\(route, \{ platformOwner, platformOwnerReady \}\)/);
  assert.match(main, /if \(active === 'collaborators' && !inventoryManager\)/);
});
