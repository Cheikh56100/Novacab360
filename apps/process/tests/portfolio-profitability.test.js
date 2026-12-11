import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPortfolioProfitability } from '../src/strategic/portfolioProfitability.js';

const team = [
  { team_member_id: 'cdm-a', display_name: 'CDM A', role_name: 'Chef de mission' },
  { team_member_id: 'cdm-b', display_name: 'CDM B', role_name: 'Chef de mission' },
  { team_member_id: 'collab-x', display_name: 'Collaborateur X', role_name: 'Collaborateur' },
  { team_member_id: 'collab-y', display_name: 'Collaborateur Y', role_name: 'Collaborateur' },
];
const costs = team.map((person) => ({ team_member_id: person.team_member_id, annual_gross_salary: 30000, annual_employer_cost: 42000, target_gross_multiple: 3, target_employer_multiple: 3 }));
const clients = [
  { id: 'a1', statutDossier: 'actif', chefMissionId: 'cdm-a', responsableId: 'collab-x' },
  { id: 'a2', statutDossier: 'actif', chefMissionId: 'cdm-a', responsableId: 'collab-x', collaborateurAssistantId: 'collab-y' },
  { id: 'b1', statutDossier: 'actif', chefMissionId: 'cdm-b', responsableId: 'collab-x' },
  { id: 'b2', statutDossier: 'actif', chefMissionId: 'cdm-b', responsableId: 'collab-y' },
  { id: 'arch', statutDossier: 'archive', chefMissionId: 'cdm-a', responsableId: 'collab-x' },
];
const budgets = ['a1','a2','b1','b2'].map((id) => ({ client_id: id, budget_year: 2026, annual_total_ht: 10000 }));

test('regroupe le budget par chef de mission et inclut le coût du CDM et des collaborateurs', () => {
  const rows = buildPortfolioProfitability({ clients, team, costs, budgets, year: 2026 });
  assert.equal(rows.length, 2);
  const a = rows.find(row => row.key === 'cdm-a');
  assert.equal(a.dossierCount, 2);
  assert.equal(a.budget, 20000);
  assert.equal(a.memberCount, 3);
  assert.ok(a.employerTotal > 0);
});

test('répartit le coût des collaborateurs partagés au prorata des dossiers sans double comptage', () => {
  const rows = buildPortfolioProfitability({ clients, team, costs, budgets, year: 2026 });
  const allocatedEmployer = rows.reduce((sum, row) => sum + row.employerTotal, 0);
  assert.equal(allocatedEmployer, costs.reduce((sum, cost) => sum + cost.annual_employer_cost, 0));
  const shared = rows.map(row => row.memberDetails.find(member => member.id === 'collab-x'));
  assert.equal(shared[0].allocation, 2 / 3);
  assert.equal(shared[1].allocation, 1 / 3);
});

test('exclut les dossiers archivés et signale les budgets manquants', () => {
  const rows = buildPortfolioProfitability({ clients, team, costs, budgets: budgets.filter(row => row.client_id !== 'a2'), year: 2026 });
  const a = rows.find(row => row.key === 'cdm-a');
  assert.equal(a.dossierCount, 2);
  assert.equal(a.missingBudgets, 1);
});
