import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProspectRow, mapProspectRow } from '../src/clientProspects.js';

const input = {
  name: 'Société Exemple', payrollCount: '3', payrollUnitPrice: '42.5',
  accountingHt: '120', bilanHt: '', agHt: null, vatBillingRate: '20',
  billingMode: 'Annuel', teamAssignment: { cdm: 'u1' },
};

test('mapping prospect conserve les valeurs et défauts historiques', () => {
  const mapped = mapProspectRow({ id: 'p1', company_name: 'Exemple', country: null, payroll_count: 2 });
  assert.equal(mapped.id, 'p1');
  assert.equal(mapped.country, 'France');
  assert.equal(mapped.payrollCount, 2);
  assert.equal(mapped.openingStatus, 'not_requested');
});

test('Process conserve le mode de facturation dans les deux sens', () => {
  const row = buildProspectRow(input, { includeBillingMode: true, now: '2026-12-10T00:00:00.000Z' });
  assert.equal(row.billing_mode, 'Annuel');
  assert.equal(mapProspectRow({ billing_mode: 'Annuel' }, { includeBillingMode: true }).billingMode, 'Annuel');
});

test('Compta conserve son contrat historique sans exposer billingMode', () => {
  const row = buildProspectRow(input, { includeBillingMode: false, now: '2026-12-10T00:00:00.000Z' });
  const mapped = mapProspectRow({ billing_mode: 'Annuel' }, { includeBillingMode: false });
  assert.equal(Object.hasOwn(row, 'billing_mode'), false);
  assert.equal(Object.hasOwn(mapped, 'billingMode'), false);
});

test('les montants vides deviennent NULL et les montants renseignés deviennent numériques', () => {
  const row = buildProspectRow(input, { now: '2026-12-10T00:00:00.000Z' });
  assert.equal(row.payroll_count, 3);
  assert.equal(row.payroll_unit_price, 42.5);
  assert.equal(row.accounting_ht, 120);
  assert.equal(row.bilan_ht, null);
  assert.equal(row.ag_ht, null);
});
