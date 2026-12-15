import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlatformRoute } from '../src/platform/platformPermissions.js';

test('la route Plateforme est autorisée uniquement au propriétaire', () => {
  assert.equal(resolvePlatformRoute('platform', true), 'platform');
  assert.equal(resolvePlatformRoute('platform', false), 'overview');
});

test('les autres routes ne sont pas modifiées par le garde Plateforme', () => {
  assert.equal(resolvePlatformRoute('clients', false), 'clients');
  assert.equal(resolvePlatformRoute('overview', true), 'overview');
});
