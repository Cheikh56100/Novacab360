import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInitialClientBudget } from '../src/clients/clientBudgetCalculations.js';

test('calculates payroll, accounting, balance sheet and AG amounts automatically', () => {
  const result = calculateInitialClientBudget({ payrollCount: '8', payrollUnitPrice: '25', accountingHt: '500', bilanHt: '1200', agHt: '300', vatRegime: 'Réel mensuel' });
  assert.equal(result.payrollHt, 200);
  assert.equal(result.bilanAgHt, 1500);
  assert.equal(result.bilanAgMonthlyHt, 125);
  assert.equal(result.totalAccountingMonthlyHt, 625);
  assert.equal(result.totalPayrollAccountingMonthlyHt, 825);
  assert.equal(result.annualPayrollHt, 2400);
  assert.equal(result.annualAccountingHt, 7500);
  assert.equal(result.annualPayrollAccountingHt, 9900);
  assert.equal(result.annualPayrollAccountingTtc, 11880);
});

test('does not apply VAT for franchise en base', () => {
  const result = calculateInitialClientBudget({ payrollCount: 1, payrollUnitPrice: 10, accountingHt: 100, bilanHt: 120, agHt: 60, vatRegime: 'Franchise en base' });
  assert.equal(result.annualPayrollAccountingTtc, result.annualPayrollAccountingHt);
});

test('handles missing optional prices as zero without NaN', () => {
  const result = calculateInitialClientBudget({ payrollCount: '', payrollUnitPrice: '', accountingHt: '', bilanHt: '', agHt: '' });
  assert.equal(result.annualPayrollAccountingHt, 0);
  assert.ok(Object.values(result).every(value => typeof value !== 'number' || Number.isFinite(value)));
});

test('uses the invoiced VAT rate independently from the declarative regime', () => {
  const result = calculateInitialClientBudget({ accountingHt: 100, vatRegime: 'CA3', vatBillingRate: '10' });
  assert.equal(result.annualTotalHt, 1200);
  assert.equal(result.annualTotalTtc, 1320);
});

test('an explicit invoiced VAT rate overrides the legacy franchise inference', () => {
  const result = calculateInitialClientBudget({ accountingHt: 100, vatRegime: 'Franchise en base', vatBillingRate: '20' });
  assert.equal(result.annualTotalTtc, 1440);
});
