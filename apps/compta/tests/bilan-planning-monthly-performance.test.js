import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthlyBilanPlanningStats, filterBilanPlanningRowsByMonth } from '../src/bilans/planningMetrics.js';

const rows = [
  { id: 'a', planned: '2027-01-08', actual: '2027-01-10', done: true },
  { id: 'b', planned: '2027-01-20', actual: '', done: false },
  { id: 'c', planned: '2027-02-02', actual: '2027-01-31', done: true },
  { id: 'd', planned: '', actual: '2027-01-05', done: true },
];

test('la comparaison mensuelle distingue le prévu, les dossiers réalisés et les sorties réelles datées', () => {
  const stats = buildMonthlyBilanPlanningStats(rows, 2027);
  assert.equal(stats.length, 12);
  assert.deepEqual({ planned: stats[0].planned, completed: stats[0].completed, actual: stats[0].actual, rate: stats[0].rate },
    { planned: 2, completed: 1, actual: 3, rate: 50 });
  assert.equal(stats[1].planned, 1);
  assert.equal(stats[1].completed, 1);
});

test('le filtre mensuel affiche les dossiers prévus pour le mois sélectionné et garde les non planifiés en vue annuelle', () => {
  assert.deepEqual(filterBilanPlanningRowsByMonth(rows, 2027, '01').map(row => row.id), ['a', 'b']);
  assert.deepEqual(filterBilanPlanningRowsByMonth(rows, 2027, 'all').map(row => row.id), ['a', 'b', 'c', 'd']);
});
