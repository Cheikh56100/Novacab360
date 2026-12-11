import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canManageDossierTransfers, activeTeamMembers, validateTransferAssignments, inspectClientAssignments } from '../src/assignments/access.js';

const team = [
  { id: 't1', nom: 'Alice Martin', role: 'collaborateur', statut: 'actif', portefeuille_id: 'CAB-1' },
  { id: 't2', nom: 'Karim Diallo', role: 'chef_mission', statut: 'actif', portefeuille_id: 'CAB-1' },
  { id: 't3', nom: 'Inactif', role: 'collaborateur', statut: 'inactif', portefeuille_id: 'CAB-1' },
  { id: 't4', nom: 'Autre cabinet', role: 'collaborateur', statut: 'actif', portefeuille_id: 'CAB-2' },
];

test('transfert réservé aux profils de direction, experts et chefs de mission', () => {
  for (const role of ['admin', 'super_admin', 'expert', 'directeur_mission', 'chef_mission', 'Chef de mission']) assert.equal(canManageDossierTransfers({ role }), true, role);
  for (const role of ['collaborateur', 'collaborateur_assistant', 'assistant', 'responsable_dossier']) assert.equal(canManageDossierTransfers({ role }), false, role);
});

test('un membre inactif ne peut pas initier un transfert même avec un rôle habilité', () => {
  assert.equal(canManageDossierTransfers({ role: 'expert', statut: 'inactif' }), false);
  assert.equal(canManageDossierTransfers({ role: 'chef_mission', statut: 'suspendu' }), false);
  assert.equal(canManageDossierTransfers({ role: 'expert', statut: 'actif' }), true);
  assert.equal(canManageDossierTransfers({ role: 'expert' }), true);
});

test('sélection des collaborateurs limitée aux membres actifs du portefeuille', () => {
  assert.deepEqual(activeTeamMembers(team, 'CAB-1').map(x => x.id), ['t1', 't2']);
});

test('validation d’un transfert à partir des identifiants réels de l’équipe', () => {
  assert.equal(validateTransferAssignments({ fromId: 't1', toId: 't2', team, portfolioId: 'CAB-1' }), '');
  assert.match(validateTransferAssignments({ fromId: 't1', toId: 't1', team, portfolioId: 'CAB-1' }), /doivent être différents/);
  assert.match(validateTransferAssignments({ fromId: 't3', toId: 't2', team, portfolioId: 'CAB-1' }), /inactif ou hors portefeuille/);
  assert.match(validateTransferAssignments({ fromId: 't1', toId: 't4', team, portfolioId: 'CAB-1' }), /inactif ou hors portefeuille/);
});

test('audit des affectations réelles détecte identifiants inconnus et noms historiques ambigus', () => {
  const issues = inspectClientAssignments([
    { id: 'c1', nom: 'Alpha', collaborateur_id: 't1', collab: 'Alice Martin' },
    { id: 'c2', nom: 'Beta', expert_id: 'unknown', expert: 'Ancien expert' },
    { id: 'c3', nom: 'Gamma', chefMission: 'Nom non rapproché' },
  ], team);
  assert.deepEqual(issues.map(x => x.issue), ['id_unknown', 'legacy_name']);
});

test('l’interface de transfert charge les membres actifs et applique la permission', () => {
  const page = readFileSync(new URL('../src/takeover/TakeoverPage.jsx', import.meta.url), 'utf8');
  assert.match(page, /canManageDossierTransfers/);
  assert.match(page, /validateTransferAssignments/);
  assert.match(page, /from_collaborator_id/);
  assert.match(page, /to_collaborator_id/);
});

test('la migration Supabase applique les permissions et contrôle les identifiants réels', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20270108_process_assignment_transfer_permissions.sql', import.meta.url), 'utf8');
  assert.match(sql, /pilotage_can_manage_dossier_transfers/);
  assert.match(sql, /as restrictive for insert/);
  assert.match(sql, /as restrictive for update/);
  assert.match(sql, /from_collaborator_id/);
  assert.match(sql, /to_collaborator_id/);
  assert.match(sql, /portefeuille_id::text = new\.portefeuille_id/);
  assert.match(sql, /lower\(coalesce\(t\.statut, 'actif'\)\) = 'actif'/);
});

test('le contrôle du pilotage comprend les affectations normalisées du bridge Novacab', () => {
  const issues = inspectClientAssignments([{ id: 'c4', nom: 'Delta', chefMissionId: 'missing-team', chefMissionName: 'Chef historique' }], team);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].role, 'Chef de mission');
  assert.equal(issues[0].issue, 'id_unknown');
});

test('la migration limite aussi la création et la modification des plans d’action', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20270108_process_assignment_transfer_permissions.sql', import.meta.url), 'utf8');
  assert.match(sql, /pilotage_action_plans_insert_manager_guard/);
  assert.match(sql, /drop policy if exists pilotage_action_plans_update/);
  assert.match(sql, /created_by = auth\.uid\(\)/);
  assert.match(sql, /assigned_to/);
  assert.match(sql, /pilotage_guard_action_plan_update/);
  assert.match(sql, /to_jsonb\(new\) - array\['status','updated_by','updated_at'\]/);
});

test('audit des affectations détecte les collaborateurs inactifs et les noms divergents', () => {
  const issues = inspectClientAssignments([
    { id: 'c5', nom: 'Epsilon', collaborateur_id: 't3', collab: 'Ancien collaborateur' },
    { id: 'c6', nom: 'Zeta', expert_id: 't1', expert: 'Alice Martin - ancien libellé' },
  ], team);
  assert.deepEqual(issues.map(x => x.issue), ['member_inactive', 'name_mismatch']);
  assert.equal(issues[1].directoryName, 'Alice Martin');
});

test('audit des affectations par nom normalise accents et espaces', () => {
  const issues = inspectClientAssignments([
    { id: 'c7', nom: 'Eta', chefMissionName: '  KARIM   DIALLO ' },
  ], team);
  assert.deepEqual(issues, []);
});
