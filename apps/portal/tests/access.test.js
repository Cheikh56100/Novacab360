import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPortalAdminAccess, isActiveMember, isSuperAdmin, resolvePortalModules, requiresPortalPasswordSetup } from '../src/access.js';

test('un collaborateur actif accède aux logiciels uniquement si le cabinet les a autorisés', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
  assert.equal(isActiveMember(member), true);
  assert.equal(hasPortalAdminAccess(member), false);
  assert.deepEqual(resolvePortalModules(member), { compta: false, process: false, ofxBridge: false, taxNotices: false, paperasse: false, temps: false, facturation: false, timeTracking: false });
  assert.equal(resolvePortalModules(member, { compta: true }).compta, true);
  assert.equal(resolvePortalModules(member, { ofxBridge: true }).ofxBridge, true);
});

test('OFX Bridge exige une habilitation explicite du cabinet et du membre', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
  assert.equal(resolvePortalModules(member).ofxBridge, false);
  assert.equal(resolvePortalModules(member, { ofxBridge: true }).ofxBridge, true);
  assert.equal(resolvePortalModules({ ...member, statut: 'inactif' }, { ofxBridge: true }).ofxBridge, false);
});

test('les espaces administratifs restent soumis à la licence Process, sauf Super Admin', () => {
  const admin = resolvePortalModules({ role: 'admin', statut: 'actif' });
  assert.equal(admin.process, false);
  assert.equal(resolvePortalModules({ role: 'admin', statut: 'actif' }, { process: true }).process, true);
  const platform = resolvePortalModules({ role: 'super_admin', statut: 'actif' });
  assert.equal(platform.process, true);
  assert.equal(platform.compta, true);
});

test('Suivi Avis exige une habilitation logicielle explicite ; Suivi AGO n’est plus un module du portail', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
  assert.equal(resolvePortalModules(member, { suiviAvis: true }).taxNotices, true);
  assert.equal(resolvePortalModules({ ...member, statut: 'inactif' }, { suiviAvis: true }).taxNotices, false);
  assert.equal('annualFilings' in resolvePortalModules(member, { suiviAgo: true }), false);
});

test('un profil inactif ne reçoit aucun accès au portail', () => {
  assert.deepEqual(resolvePortalModules({ role: 'admin', statut: 'inactif' }), { compta: false, process: false, ofxBridge: false, taxNotices: false, paperasse: false, temps: false, facturation: false, timeTracking: false });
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

test('seul le rôle super_admin ouvre le centre de contrôle global', () => {
  assert.equal(isSuperAdmin({ role: 'super_admin' }), true);
  assert.equal(isSuperAdmin({ roles: ['Super Admin'] }), true);
  assert.equal(isSuperAdmin({ role: 'admin' }), false);
  assert.equal(isSuperAdmin({ role: 'collaborateur' }), false);
});

test('Ressources du cabinet exigent une habilitation explicite', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
  assert.equal(resolvePortalModules(member).paperasse, false);
  assert.equal(resolvePortalModules(member, { paperasse: true }).paperasse, true);
  assert.equal(resolvePortalModules({ ...member, statut: 'inactif' }, { paperasse: true }).paperasse, false);
});

test('NOVACAB Temps exige une habilitation explicite du cabinet et du membre', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
  assert.equal(resolvePortalModules(member).timeTracking, false);
  assert.equal(resolvePortalModules(member, { temps: true }).timeTracking, true);
  assert.equal(resolvePortalModules({ ...member, statut: 'inactif' }, { temps: true }).timeTracking, false);
  assert.equal(resolvePortalModules({ role: 'super_admin', statut: 'actif' }).timeTracking, true);
});

test('NOVACAB Facturation exige une habilitation explicite et un membre actif', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
  assert.equal(resolvePortalModules(member).facturation, false);
  assert.equal(resolvePortalModules(member, { facturation: true }).facturation, true);
  assert.equal(resolvePortalModules({ ...member, statut: 'inactif' }, { facturation: true }).facturation, false);
  assert.equal(resolvePortalModules({ role: 'super_admin', statut: 'actif' }).facturation, true);
});

test('Entrée en mission reste indépendante et exige une habilitation explicite, sauf Super Admin', () => {
  const member = { role: 'collaborateur', statut: 'actif' };
});
