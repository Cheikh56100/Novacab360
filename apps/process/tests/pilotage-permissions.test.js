import test from 'node:test';
import assert from 'node:assert/strict';
import { canManagePilotageActions, canUpdatePilotageAction } from '../src/strategic/permissions.js';

test('création des plans d’action réservée aux rôles de pilotage', () => {
  for (const role of ['admin', 'super_admin', 'expert', 'directeur_mission', 'chef_mission']) assert.equal(canManagePilotageActions({ role }), true, role);
  for (const role of ['collaborateur', 'assistant', 'responsable_dossier']) assert.equal(canManagePilotageActions({ role }), false, role);
});

test('un collaborateur ne met à jour que ses actions créées ou affectées', () => {
  const member = { id: 'team-2', role: 'collaborateur' };
  assert.equal(canUpdatePilotageAction(member, { assigned_to: 'team-2' }, 'user-2'), true);
  assert.equal(canUpdatePilotageAction(member, { created_by: 'user-2' }, 'user-2'), true);
  assert.equal(canUpdatePilotageAction(member, { assigned_to: 'team-3', created_by: 'user-3' }, 'user-2'), false);
  assert.equal(canUpdatePilotageAction({ role: 'expert' }, {}, 'user-1'), true);
});
