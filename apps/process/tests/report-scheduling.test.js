import test from 'node:test';
import assert from 'node:assert/strict';
import { dueSchedules, nextReportDate, reportPeriod } from '../src/procedures/reportScheduling.js';
import fs from 'node:fs';
const migration = fs.readFileSync(new URL('../supabase/migrations/20261214_pilotage_scheduled_reports.sql', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../src/procedures/ReportsPage.jsx', import.meta.url), 'utf8');

test('calcule les prochaines échéances mensuelles, trimestrielles et annuelles', () => {
  assert.equal(nextReportDate('2026-01-31', 'monthly'), '2026-02-01');
  assert.equal(nextReportDate('2026-02-15', 'quarterly'), '2026-04-01');
  assert.equal(nextReportDate('2024-02-29', 'yearly'), '2025-01-01');
});
test('identifie uniquement les programmations actives arrivées à échéance', () => {
  const items = [{ id: 1, is_active: true, next_run_date: '2026-05-01' }, { id: 2, is_active: false, next_run_date: '2026-01-01' }, { id: 3, is_active: true, next_run_date: '2026-06-01' }];
  assert.deepEqual(dueSchedules(items, '2026-05-01').map(x => x.id), [1]);
});
test('calcule les périodes rétrospectives selon la fréquence', () => {
  assert.deepEqual(reportPeriod('2026-06-01', 'monthly'), { from: '2026-05-01', to: '2026-05-31' });
  assert.deepEqual(reportPeriod('2026-07-01', 'quarterly'), { from: '2026-04-01', to: '2026-06-30' });
  assert.deepEqual(reportPeriod('2027-01-01', 'yearly'), { from: '2026-01-01', to: '2026-12-31' });
});
test('les programmations et historiques sont cloisonnés par portefeuille avec RLS', () => {
  for (const table of ['pilotage_report_schedules', 'pilotage_report_runs']) assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`));
  assert.match(migration, /pilotage_current_portfolio_id/);
  assert.match(migration, /generated_by=auth\.uid\(\)/);
  assert.match(page, /pilotage_report_schedules/);
  assert.match(page, /pilotage_report_runs/);
  assert.match(page, /L’exécution réellement automatique en arrière-plan/);
  assert.doesNotMatch(page, /service_role|SUPABASE_SERVICE_ROLE/);
});
