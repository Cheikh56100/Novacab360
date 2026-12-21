import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyBudgetDisplayValue } from '../src/strategic/annualBillingDisplay.js';

test('annual billing excludes the two monthly totals from display only', () => {
  const budget = { billing_mode: 'Annuel', total_monthly_ht: 125.5, total_accounting_monthly_ht: 100, annual_total_ht: 1506, annual_total_ttc: 1807.2 };
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_monthly_ht'), 0);
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_accounting_monthly_ht'), 0);
  assert.equal(monthlyBudgetDisplayValue(budget, 'annual_total_ht'), 1506);
  assert.equal(monthlyBudgetDisplayValue(budget, 'annual_total_ttc'), 1807.2);
  assert.equal(budget.total_monthly_ht, 125.5, 'stored amount is preserved');
});

test('monthly billing keeps the monthly totals unchanged', () => {
  const budget = { billing_mode: 'Mensuel', total_monthly_ht: 125.5, total_accounting_monthly_ht: 100 };
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_monthly_ht'), 125.5);
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_accounting_monthly_ht'), 100);
});
