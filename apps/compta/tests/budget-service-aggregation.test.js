import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeBudgetServiceRows } from '../src/strategic/budgetServiceAggregation.js';

test('uses versioned services as the source of truth and keeps services separate', () => {
  const rows = mergeBudgetServiceRows([{ client_id: 'c1', budget_year: 2026, billing_mode: 'Mensuel', annual_total_ht: 9999, vat_billing_rate: 10 }], [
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
  assert.equal(rows[0].annual_accounting_ht, 1770);
  assert.equal(rows[0].total_accounting_monthly_ht, 147.5);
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


test('annual billing stays annual and never appears in monthly totals', () => {
  const [budget] = mergeBudgetServiceRows([{ client_id: 'a', budget_year: 2026, billing_mode: 'Annuel', vat_billing_rate: 20 }], [
    { client_id: 'a', service_code: 'comptabilite', annual_ht: 1200 },
    { client_id: 'a', service_code: 'bilan', annual_ht: 300 },
  ], 2026);
  assert.equal(budget.billing_mode, 'Annuel');
  assert.equal(budget.annual_total_ht, 1500);
  assert.equal(budget.annual_total_ttc, 1800);
  assert.equal(budget.total_monthly_ht, null);
  assert.equal(budget.total_accounting_monthly_ht, null);
  assert.equal(budget.payroll_ht, null);
});

test('monthly billing retains monthly breakdown while preserving annual amount', () => {
  const [budget] = mergeBudgetServiceRows([{ client_id: 'm', budget_year: 2026, billing_mode: 'Mensuel' }], [
    { client_id: 'm', service_code: 'comptabilite', annual_ht: 1200 },
    { client_id: 'm', service_code: 'paie', annual_ht: 600 },
  ], 2026);
  assert.equal(budget.billing_mode, 'Mensuel');
  assert.equal(budget.total_monthly_ht, 150);
  assert.equal(budget.total_accounting_monthly_ht, 100);
  assert.equal(budget.payroll_ht, 50);
  assert.equal(budget.annual_total_ht, 1800);
});

test('unknown billing mode is not silently treated as monthly', () => {
  const [budget] = mergeBudgetServiceRows([], [{ client_id: 'u', service_code: 'comptabilite', annual_ht: 1200 }], 2026);
  assert.equal(budget.billing_mode, 'À confirmer');
  assert.equal(budget.total_monthly_ht, null);
  assert.equal(budget.total_accounting_monthly_ht, null);
  assert.equal(budget.annual_total_ht, 1200);
});

