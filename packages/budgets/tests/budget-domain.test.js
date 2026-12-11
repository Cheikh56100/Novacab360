import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAnnualBillingMode,
  isMonthlyBillingMode,
  monthlyBudgetDisplayValue,
  mergeBudgetServiceRows,
  htToTtc,
  ttcToHt,
  normalizeVatRate,
  payrollMonthlyHt,
  BUDGET_SERVICE_CODES,
} from '../src/index.js';

test('le catalogue commun sépare les prestations mensuelles et annuelles', () => {
  assert.deepEqual(BUDGET_SERVICE_CODES.map(({ code, frequency }) => [code, frequency]), [
    ['comptabilite', 'monthly'], ['box', 'monthly'], ['paie', 'monthly'], ['bilan', 'annual'], ['ag_ago', 'annual'],
  ]);
});

test('les dossiers annuels et à confirmer sont exclus des totaux mensuels', () => {
  assert.equal(isAnnualBillingMode('Annuel'), true);
  assert.equal(isMonthlyBillingMode('Mensuel'), true);
  assert.equal(monthlyBudgetDisplayValue({ billing_mode: 'Annuel', total_monthly_ht: 900 }, 'total_monthly_ht'), null);
  assert.equal(monthlyBudgetDisplayValue({ billing_mode: 'À confirmer', total_accounting_monthly_ht: 900 }, 'total_accounting_monthly_ht'), null);
  assert.equal(monthlyBudgetDisplayValue({ billing_mode: 'Mensuel', total_monthly_ht: 900 }, 'total_monthly_ht'), 900);
});

test('les prestations versionnées restent distinctes et remplacent le total historique sans cumul', () => {
  const [budget] = mergeBudgetServiceRows([
    { client_id: 'c1', budget_year: 2026, billing_mode: 'Annuel', annual_total_ht: 9999, vat_billing_rate: 10 },
  ], [
    { client_id: 'c1', service_code: 'comptabilite', annual_ht: 1200 },
    { client_id: 'c1', service_code: 'box', annual_ht: 120 },
    { client_id: 'c1', service_code: 'paie', annual_ht: 600 },
    { client_id: 'c1', service_code: 'bilan', annual_ht: 300 },
    { client_id: 'c1', service_code: 'ag_ago', annual_ht: 150 },
  ], 2026);
  assert.equal(budget.annual_total_ht, 2370);
  assert.equal(budget.annual_total_ttc, 2607);
  assert.equal(budget.service_breakdown.bilan, 300);
  assert.equal(budget.service_breakdown.ag_ago, 150);
  assert.equal(budget.total_monthly_ht, null);
  assert.equal(budget.total_accounting_monthly_ht, null);
});

test('la facturation mensuelle restitue les équivalents mensuels sans perdre le total annuel', () => {
  const [budget] = mergeBudgetServiceRows([{ client_id: 'c2', budget_year: 2026, billing_mode: 'Mensuel' }], [
    { client_id: 'c2', service_code: 'comptabilite', annual_ht: 1200 },
    { client_id: 'c2', service_code: 'paie', annual_ht: 600 },
    { client_id: 'c2', service_code: 'bilan', annual_ht: 300 },
    { client_id: 'c2', service_code: 'ag_ago', annual_ht: 150 },
  ], 2026);
  assert.equal(budget.annual_total_ht, 2250);
  assert.equal(budget.total_monthly_ht, 187.5);
  assert.equal(budget.total_accounting_monthly_ht, 137.5);
});

test('les budgets historiques restent intacts en l’absence de prestations versionnées', () => {
  const legacy = [{ client_id: 'legacy', budget_year: 2026, annual_total_ht: 500 }];
  assert.deepEqual(mergeBudgetServiceRows(legacy, [], 2026), legacy);
});

test('les calculs HT/TTC et la paie utilisent les règles monétaires communes', () => {
  assert.equal(htToTtc(100, 20), 120);
  assert.equal(ttcToHt(120, 20), 100);
  assert.equal(normalizeVatRate('10'), 10);
  assert.equal(payrollMonthlyHt(12, 35), 420);
  assert.throws(() => normalizeVatRate(120), RangeError);
  assert.throws(() => payrollMonthlyHt(-1, 35), RangeError);
});
