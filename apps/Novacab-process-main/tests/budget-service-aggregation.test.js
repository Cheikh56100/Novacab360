import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeBudgetServiceRows } from '../src/strategic/budgetServiceAggregation.js';

test('uses versioned services as the source of truth and keeps services separate', () => {
  const rows = mergeBudgetServiceRows([{ client_id: 'c1', budget_year: 2026, annual_total_ht: 9999, vat_billing_rate: 10 }], [
    { client_id: 'c1', service_code: 'comptabilite', annual_ht: 1200 },
    { client_id: 'c1', service_code: 'box', annual_ht: 120 },
    { client_id: 'c1', service_code: 'paie', annual_ht: 600 },
    { client_id: 'c1', service_code: 'bilan', annual_ht: 300 },
    { client_id: 'c1', service_code: 'ag_ago', annual_ht: 150 },
  ], 2026);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].budget_source, 'versioned_services');
  assert.equal(rows[0].annual_total_ht, 2370);
  assert.equal(rows[0].annual_payroll_ht, 600);
  assert.equal(rows[0].annual_accounting_ht, 1320);
  assert.equal(rows[0].service_breakdown.bilan, 300);
  assert.equal(rows[0].service_breakdown.ag_ago, 150);
  assert.equal(rows[0].annual_total_ttc, 2607);
});

test('preserves legacy budgets for clients without versioned services', () => {
  const legacy = [{ client_id: 'legacy', budget_year: 2026, annual_total_ht: 500 }];
  const rows = mergeBudgetServiceRows(legacy, [], 2026);
  assert.deepEqual(rows, legacy);
});

test('does not mix service rows from another year or unsupported codes', () => {
  const rows = mergeBudgetServiceRows([], [
    { client_id: 'c1', service_code: 'paie', annual_ht: 120, budget_year: 2025 },
    { client_id: 'c1', service_code: 'unknown', annual_ht: 900 },
  ], 2026);
  assert.equal(rows.length, 0);
});
