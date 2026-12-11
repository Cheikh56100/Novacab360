import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPortalAdminAccess, isActiveMember, resolvePortalModules, requiresPortalPasswordSetup } from '../src/access.js';

test('un collaborateur actif accède à Compta mais pas à Process dans le portail initial', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
  assert.equal(isActiveMember(member), true);
  assert.equal(hasPortalAdminAccess(member), false);
  assert.deepEqual(resolvePortalModules(member), { compta: true, process: false, taxNotices: false, annualFilings: false });
});

test('les rôles admin et super_admin accèdent aux espaces administratifs', () => {
  for (const role of ['admin', 'super_admin']) {
    const modules = resolvePortalModules({ role, statut: 'actif' });
    assert.equal(modules.process, true);
    assert.equal(modules.taxNotices, true);
    assert.equal(modules.annualFilings, true);
  }
});

test('un profil inactif ne reçoit aucun accès au portail', () => {
  assert.deepEqual(resolvePortalModules({ role: 'admin', statut: 'inactif' }), { compta: false, process: false, taxNotices: false, annualFilings: false });
});

test('les variantes accentuées et les rôles multiples sont normalisés', () => {
  assert.equal(hasPortalAdminAccess({ role: 'Collaborateur', roles: ['Super Admin'] }), true);
  assert.equal(isActiveMember({ statut: 'Actif' }), true);
});

test('le portail impose la création du mot de passe après une invitation ou une récupération', () => {
  assert.equal(requiresPortalPasswordSetup('PASSWORD_RECOVERY', { user_metadata: {} }), true);
  assert.equal(requiresPortalPasswordSetup('SIGNED_IN', { user_metadata: { invited_by_platform: true } }), true);
  assert.equal(requiresPortalPasswordSetup('SIGNED_IN', { user_metadata: {} }), false);
});
