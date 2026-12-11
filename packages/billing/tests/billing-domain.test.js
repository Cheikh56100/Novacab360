import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCommercialTotals, invoiceOutstanding, isInvoiceOverdue, summarizeReceivables, validateReceipt } from '../src/index.js';

test('calcul commercial partagé : arrondis par ligne et TVA distincte', () => {
  const result = calculateCommercialTotals([
    { designation: 'Comptabilité', quantity: 1, unit_price_ht: 100, discount_rate: 10, vat_rate: 20 },
    { designation: 'Bilan', quantity: 1, unit_price_ht: 200, discount_rate: 0, vat_rate: 10 },
  ]);
  assert.deepEqual([result.ht, result.vat, result.ttc], [290, 38, 328]);
});
test('reste dû calculé depuis le TTC et les règlements cumulés', () => {
  assert.equal(invoiceOutstanding({ totals: { ttc: 120 }, paid_amount: 45.25 }), 74.75);
});
test('créances échues et ouvertes excluent les factures soldées', () => {
  const result = summarizeReceivables([
    { status: 'issued', due_date: '2026-01-01', totals: { ttc: 100 }, paid_amount: 20 },
    { status: 'paid', due_date: '2026-01-01', totals: { ttc: 50 }, paid_amount: 50 },
  ], new Date('2026-02-01T12:00:00'));
  assert.equal(result.open.length, 1); assert.equal(result.overdue.length, 1);
  assert.equal(result.openTotal, 80); assert.equal(result.overdueTotal, 80);
});
test('validation encaissement exige client, date, montant positif et moyen reconnu', () => {
  assert.throws(() => validateReceipt({ portefeuilleId: 'p', clientId: 'c', amount: 0, receiptDate: '2026-01-01', paymentMethod: 'transfer' }), /positif/);
  assert.deepEqual(validateReceipt({ portefeuilleId: 'p', clientId: 'c', amount: '12.345', receiptDate: '2026-01-01', paymentMethod: 'transfer' }), { amount: 12.35, receiptDate: '2026-01-01' });
});
test('retard dépend de l’échéance et du solde restant', () => {
  assert.equal(isInvoiceOverdue({ status: 'issued', due_date: '2026-01-01', totals: { ttc: 100 }, paid_amount: 100 }, new Date('2026-02-01')), false);
});

test('dépôt injecté : les lectures factures sont bornées au portefeuille et au client demandé', async () => {
  const { createBillingRepository } = await import('../src/index.js');
  const calls = [];
  const query = {
    select(value) { calls.push(['select', value]); return this; },
    eq(key, value) { calls.push(['eq', key, value]); return this; },
    order(key, value) { calls.push(['order', key, value]); return this; },
    limit(value) { calls.push(['limit', value]); return this; },
    then(resolve) { return Promise.resolve({ data: [{ id: 'inv-1' }], error: null }).then(resolve); },
  };
  const repo = createBillingRepository({ from(table) { calls.push(['from', table]); return query; } });
  const rows = await repo.listInvoices('portfolio-1', { clientId: 'client-1', limit: 50 });
  assert.deepEqual(rows, [{ id: 'inv-1' }]);
  assert.ok(calls.some(call => call[0] === 'eq' && call[1] === 'portefeuille_id' && call[2] === 'portfolio-1'));
  assert.ok(calls.some(call => call[0] === 'eq' && call[1] === 'client_id' && call[2] === 'client-1'));
  assert.ok(calls.some(call => call[0] === 'limit' && call[1] === 50));
});
