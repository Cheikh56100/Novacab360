import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessPlatform, isPlatformOwner } from '../src/platform/platformPermissions.js';

test('un utilisateur non propriétaire ne possède aucun accès Plateforme', () => {
  for (const value of [false, null, undefined, 0, 'true', {}, 'super_admin']) {
    assert.equal(isPlatformOwner(value), false);
    assert.equal(canAccessPlatform(value), false);
  }
});

test('seul le booléen vrai renvoyé par le RPC propriétaire ouvre Plateforme', () => {
  assert.equal(isPlatformOwner(true), true);
  assert.equal(canAccessPlatform(true), true);
});
