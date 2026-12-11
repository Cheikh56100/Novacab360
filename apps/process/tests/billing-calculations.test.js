import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCommercialTotals } from '../src/billing/calculations.js';

test('calcule HT, remise, TVA et TTC avec arrondi au centime par ligne', () => {
  const r = calculateCommercialTotals([
    { designation: 'Mission', quantity: 2, unit_price_ht: 100, discount_rate: 10, vat_rate: 20 },
    { designation: 'Frais', quantity: 1, unit_price_ht: 19.99, discount_rate: 0, vat_rate: 10 }
  ]);
  assert.equal(r.ht, 199.99);
  assert.equal(r.vat, 38);
  assert.equal(r.ttc, 237.99);
});

test('accepte une prestation exonérée de TVA et un montant nul', () => {
  const r = calculateCommercialTotals([{ quantity: 1, unit_price_ht: 0, discount_rate: 0, vat_rate: 0 }]);
  assert.deepEqual([r.ht, r.vat, r.ttc], [0, 0, 0]);
});

test('refuse une quantité ou une remise invalide', () => {
  assert.throws(() => calculateCommercialTotals([{ quantity: -1, unit_price_ht: 10, discount_rate: 0, vat_rate: 20 }]));
  assert.throws(() => calculateCommercialTotals([{ quantity: 1, unit_price_ht: 10, discount_rate: 120, vat_rate: 20 }]));
});
