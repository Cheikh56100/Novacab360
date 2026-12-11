import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyBudgetDisplayValue } from '../src/strategic/annualBillingDisplay.js';

test('annual billing hides monthly totals but preserves annual totals', () => {
  const budget = { billing_mode: 'Annuel', total_monthly_ht: 825, total_accounting_monthly_ht: 625, annual_total_ht: 9900 };
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_monthly_ht'), null);
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_accounting_monthly_ht'), null);
  assert.equal(monthlyBudgetDisplayValue(budget, 'annual_total_ht'), 9900);
});

test('unconfirmed billing is not assumed to be monthly', () => {
  assert.equal(monthlyBudgetDisplayValue({ billing_mode: 'À confirmer', total_monthly_ht: 100 }, 'total_monthly_ht'), null);
});

test('monthly billing keeps monthly totals visible', () => {
  assert.equal(monthlyBudgetDisplayValue({ billing_mode: 'Mensuel', total_monthly_ht: 100 }, 'total_monthly_ht'), 100);
});
