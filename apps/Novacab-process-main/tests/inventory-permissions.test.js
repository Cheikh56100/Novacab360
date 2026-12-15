import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { canManageCollaboratorInventory } from '../src/inventory/permissions.js';

test('la gestion de l’inventaire est réservée aux profils d’encadrement', () => {
  for (const role of ['admin', 'super_admin', 'expert', 'directeur_mission', 'Directeur de mission']) {
    assert.equal(canManageCollaboratorInventory({ role }), true, role);
  }
  for (const role of ['collaborateur', 'chef_mission', 'responsable_dossier', 'assistant']) {
    assert.equal(canManageCollaboratorInventory({ role }), false, role);
  }
});

test('un rôle habilité secondaire est pris en compte', () => {
  assert.equal(canManageCollaboratorInventory({ role: 'collaborateur', roles: ['expert'] }), true);
});

test('l’interface de l’inventaire masque les actions de gestion aux profils non habilités', () => {
  const page = fs.readFileSync('src/inventory/InventoryPage.jsx', 'utf8');
  assert.match(page, /if\(!canManage\)return/);
  assert.match(page, /canManage&&<button className="iv-btn primary"/);
  assert.match(page, /Consultation seule/);
});
