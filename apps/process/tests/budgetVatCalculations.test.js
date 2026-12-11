import test from 'node:test';
import assert from 'node:assert/strict';
import { htToTtc, ttcToHt, normalizeVatRate, payrollMonthlyHt } from '../src/strategic/budgetVatCalculations.js';

test('HT vers TTC applique le taux choisi et arrondit au centime', () => {
  assert.equal(htToTtc(100, 20), 120);
  assert.equal(htToTtc(100, 10), 110);
  assert.equal(htToTtc(100, 5.5), 105.5);
  assert.equal(htToTtc(100, 0), 100);
});
test('TTC saisi recalcule le HT avec le taux choisi', () => {
  assert.equal(ttcToHt(120, 20), 100);
  assert.equal(ttcToHt(110, 10), 100);
  assert.equal(ttcToHt(105.5, 5.5), 100);
});
test('taux invalide refuse et taux historique absent garde le fallback explicite', () => {
  assert.equal(normalizeVatRate(null), 20);
  assert.throws(() => normalizeVatRate(120), RangeError);
});
test('paie calcule quantité multipliée par prix unitaire', () => {
  assert.equal(payrollMonthlyHt(12, 25), 300);
  assert.equal(payrollMonthlyHt('', 25), null);
});
