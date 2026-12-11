import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateInitialClientBudget,
  calculateClientHealthScore,
  normalizeNafCode,
  resolveVatBillingRate,
  buildBillingSuspensionUpdate,
} from '../src/index.js';

test('le package expose les règles de facturation et conserve la TVA explicite', () => {
  assert.equal(resolveVatBillingRate({ vatRegime: 'CA3', vatBillingRate: '10' }), 0.1);
  const budget = calculateInitialClientBudget({ accountingHt: 100, vatRegime: 'CA3', vatBillingRate: '10' });
  assert.equal(budget.annualTotalHt, 1200);
  assert.equal(budget.annualTotalTtc, 1320);
});

test('le package expose la normalisation NAF et le calcul de santé client', () => {
  assert.equal(normalizeNafCode('6201z'), '62.01Z');
  const score = calculateClientHealthScore({ director: { involvement: 'tres_implique' } });
  assert.equal(score.score, 5);
  assert.equal(score.completion, 5);
});

test('une suspension d’honoraires conserve une trace datée et motivée', () => {
  const result = buildBillingSuspensionUpdate({}, {
    billingSuspended: true,
    billingSuspensionReason: 'Attente de pièces',
    billingSuspensionExpectedResumeDate: '2027-03-01',
  }, 'user-1', '2026-12-10T10:00:00.000Z');
  assert.equal(result.billingSuspended, true);
  assert.equal(result.billingSuspensionHistory[0].reason, 'Attente de pièces');
  assert.equal(result.billingSuspensionHistory[0].expectedResumeDate, '2027-03-01');
});
