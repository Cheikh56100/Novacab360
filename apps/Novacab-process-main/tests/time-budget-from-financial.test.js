import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAnnualTimeBudget, getAnnualServiceAmounts } from '../src/strategic/timeBudgetFromFinancial.js';

test('converts legacy annual and monthly financial components into annual HT amounts', () => {
  assert.deepEqual(getAnnualServiceAmounts({ annual_accounting_ht: 6000, box_ht: 50, payroll_ht: 100, bilan_ag_monthly_ht: 200 }), {
    comptabilite: 6000, box: 600, paie: 1200, bilan: 2400, ag_ago: 0,
  });
});

test('calculates hours per service using cabinet hourly rates', () => {
  const result = calculateAnnualTimeBudget({ annual_total_ht: 12000, service_breakdown: { comptabilite: 6000, box: 0, paie: 3000, bilan: 3000, ag_ago: 0 } }, [
    { service_code: 'comptabilite', hourly_rate_ht: 75 },
    { service_code: 'paie', hourly_rate_ht: 60 },
    { service_code: 'bilan', hourly_rate_ht: 100 },
  ]);
  assert.equal(result.budgetHours, 160);
  assert.equal(result.budgetMinutes, 9600);
  assert.deepEqual(result.missingRates, []);
});

test('does not invent hours when a required service rate is missing', () => {
  const result = calculateAnnualTimeBudget({ annual_total_ht: 6000, annual_accounting_ht: 6000 }, []);
  assert.equal(result.budgetHours, null);
  assert.deepEqual(result.missingRates, ['comptabilite']);
});

test('keeps any unallocated financial remainder visible as a forfait component', () => {
  const result = calculateAnnualTimeBudget({ annual_total_ht: 9000, annual_accounting_ht: 6000 }, [
    { service_code: 'comptabilite', hourly_rate_ht: 75 },
    { service_code: 'forfait', hourly_rate_ht: 90 },
  ]);
  assert.ok(Math.abs(result.budgetHours - 113.33333333333333) < 1e-9);
  assert.equal(result.serviceDetails.find(row => row.serviceCode === 'forfait').annualHt, 3000);
});
