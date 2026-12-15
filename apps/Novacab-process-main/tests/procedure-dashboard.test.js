import test from 'node:test';
import assert from 'node:assert/strict';
import { groupCount, isLate, procedureProgress, summarizeProcedures } from '../src/procedures/dashboardMetrics.js';

test('progression pondérée : seules les étapes obligatoires comptent lorsqu’elles existent', () => {
  const row = { status: 'in_progress', pilotage_procedure_steps: [
    { is_required: true, weight: 2, status: 'completed' },
    { is_required: true, weight: 1, status: 'todo' },
    { is_required: false, weight: 10, status: 'completed' }
  ] };
  assert.equal(procedureProgress(row), 67);
});

test('progression de secours : les étapes facultatives sont utilisées si aucune obligatoire', () => {
  assert.equal(procedureProgress({ pilotage_procedure_steps: [{ is_required: false, weight: 1, status: 'completed' }] }), 100);
});

test('les échéances dépassées excluent les procédures terminales', () => {
  assert.equal(isLate({ due_date: '2026-11-11', status: 'in_progress' }, '2026-11-12'), true);
  assert.equal(isLate({ due_date: '2026-11-11', status: 'completed' }, '2026-11-12'), false);
  assert.equal(isLate({ due_date: '2026-11-12', status: 'blocked' }, '2026-11-12'), false);
});

test('synthèse : taux de clôture, blocages, retards et délai moyen', () => {
  const rows = [
    { status: 'completed', created_at: '2026-11-01T00:00:00Z', completed_at: '2026-11-04T00:00:00Z', due_date: '2026-11-03', pilotage_procedure_steps: [] },
    { status: 'blocked', due_date: '2026-11-10', pilotage_procedure_steps: [{ status: 'blocked' }] },
    { status: 'in_progress', due_date: '2026-11-15', pilotage_procedure_steps: [] }
  ];
  const result = summarizeProcedures(rows, '2026-11-12');
  assert.deepEqual({ total: result.total, completed: result.completed, active: result.active, late: result.late, blocked: result.blocked, completionRate: result.completionRate, averageDuration: result.averageDuration },
    { total: 3, completed: 1, active: 2, late: 1, blocked: 1, completionRate: 33, averageDuration: 3 });
});

test('groupCount agrège les catégories manquantes sous un libellé explicite', () => {
  assert.deepEqual(groupCount([{ category: 'EBICS' }, { category: 'EBICS' }, {}], 'category', value => value || 'Autre'), [
    { name: 'EBICS', count: 2 }, { name: 'Autre', count: 1 }
  ]);
});
