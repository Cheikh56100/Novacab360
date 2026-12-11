import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { canManageAdministration } from '../src/administration/permissions.js';
import { validateAdminRequestPatch } from '../src/administration/requestValidation.js';

test('les rôles du cockpit correspondent aux rôles autorisés par process_is_admin', () => {
  for (const role of ['admin', 'super_admin', 'expert', 'direction', 'directeur', 'associé', 'Associe']) {
    assert.equal(canManageAdministration({ role }), true, role);
  }
  for (const role of ['directeur_mission', 'chef_mission', 'collaborateur', 'assistant']) {
    assert.equal(canManageAdministration({ role }), false, role);
  }
});

test('un membre inactif ne peut pas ouvrir le cockpit même avec un rôle habilité', () => {
  assert.equal(canManageAdministration({ role: 'expert', statut: 'inactif' }), false);
  assert.equal(canManageAdministration({ role: 'admin', statut: 'suspendu' }), false);
  assert.equal(canManageAdministration({ role: 'expert', statut: 'actif' }), true);
  assert.equal(canManageAdministration({ role: 'expert' }), true);
});

test('un rôle secondaire habilité ouvre le cockpit, sans dépendre du rôle principal', () => {
  assert.equal(canManageAdministration({ role: 'collaborateur', roles: ['chef_mission', 'Expert'] }), true);
  assert.equal(canManageAdministration({ role: 'collaborateur', roles: ['chef_mission'] }), false);
});

test('les libellés accentués, espaces et tirets sont normalisés sans élargir les permissions', () => {
  assert.equal(canManageAdministration({ role: '  Associé  ' }), true);
  assert.equal(canManageAdministration({ role: 'SUPER-ADMIN' }), true);
  assert.equal(canManageAdministration({ role: 'Directeur de mission' }), false);
});

test('la clôture d’une demande historique Novacab est bloquée au niveau API', () => {
  const request = { source: 'novacab', native_id: 'legacy-1' };
  assert.match(validateAdminRequestPatch(request, { status: 'termine' }), /double validation sécuris/);
  assert.match(validateAdminRequestPatch(request, { status: 'termine_avec_reserves' }), /double validation sécuris/);
  assert.equal(validateAdminRequestPatch(request, { status: 'en_cours' }), '');
});

test('les demandes Process conservent le circuit de double validation', () => {
  const request = { source: 'process', id: 'process-1' };
  assert.equal(validateAdminRequestPatch(request, { status: 'termine' }), '');
  assert.equal(validateAdminRequestPatch(request, { status: 'validation_collaborateur' }), '');
});

test('le cockpit utilise le module centralisé de permissions', () => {
  const page = fs.readFileSync(new URL('../src/AdministrationPage.jsx', import.meta.url), 'utf8');
  assert.match(page, /import \{ canManageAdministration \} from '\.\/administration\/permissions'/);
  assert.match(page, /const isManager = canManageAdministration/);
});

test('la fonction SQL Administration normalise les espaces et tirets comme le front', () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/20270109_process_admin_role_normalization.sql', import.meta.url), 'utf8');
  assert.match(sql, /regexp_replace\(trim\(coalesce\(t\.role::text/);
  assert.match(sql, /regexp_replace\(trim\(r\.role_name\)/);
  assert.match(sql, /auth_user_id = auth\.uid\(\)/);
  assert.match(sql, /portefeuille_id::text = p_portefeuille_id/);
  assert.match(sql, /lower\(trim\(coalesce\(t\.statut, 'actif'\)\)\) = 'actif'/);
});
