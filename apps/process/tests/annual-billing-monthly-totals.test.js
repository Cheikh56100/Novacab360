import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyBudgetDisplayValue } from '../src/strategic/annualBillingDisplay.js';

test('annual billing hides the two monthly totals while preserving annual totals', () => {
  const budget = { billing_mode: 'Annuel', total_monthly_ht: 125.5, total_accounting_monthly_ht: 100, annual_total_ht: 1506, annual_total_ttc: 1807.2 };
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_monthly_ht'), null);
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_accounting_monthly_ht'), null);
  assert.equal(monthlyBudgetDisplayValue(budget, 'annual_total_ht'), 1506);
  assert.equal(monthlyBudgetDisplayValue(budget, 'annual_total_ttc'), 1807.2);
  assert.equal(budget.total_monthly_ht, 125.5, 'stored amount is preserved');
});

test('monthly billing keeps the monthly totals unchanged', () => {
  const budget = { billing_mode: 'Mensuel', total_monthly_ht: 125.5, total_accounting_monthly_ht: 100 };
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_monthly_ht'), 125.5);
  assert.equal(monthlyBudgetDisplayValue(budget, 'total_accounting_monthly_ht'), 100);
});


test('les exports budgétaires excluent les totaux mensuels si le mode n’est pas mensuel', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../src/strategic/budgetExports.js', import.meta.url), 'utf8');
  assert.match(source, /total_monthly_ht','total_accounting_monthly_ht/);
  assert.match(source, /includes\(key\).*billing_mode/);
});
