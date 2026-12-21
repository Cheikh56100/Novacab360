import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBillingSuspensionUpdate } from '../src/clients/clientBillingRules.js';
import { readFile } from 'node:fs/promises';

test('la suspension conserve son motif, sa date et son échéance prévisionnelle dans l’historique', () => {
  const result = buildBillingSuspensionUpdate({}, { billingSuspended: true, billingSuspensionReason: 'Attente de pièces', billingSuspensionExpectedResumeDate: '2027-02-01' }, 'user-a', '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspended, true);
  assert.equal(result.billingSuspendedAt, '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspendedBy, 'user-a');
  assert.equal(result.billingSuspensionHistory[0].expectedResumeDate, '2027-02-01');
});

test('la reprise est datée, motivée et conserve les événements précédents', () => {
  const current = { billingSuspended: true, billingSuspendedAt: '2026-10-01T00:00:00.000Z', billingSuspensionExpectedResumeDate: '2027-01-01', billingSuspensionHistory: [{ event: 'suspension' }] };
  const result = buildBillingSuspensionUpdate(current, { billingSuspended: false, billingResumeReason: 'Reprise validée' }, 'user-b', '2026-11-27T11:00:00.000Z');
  assert.equal(result.billingSuspended, false);
  assert.equal(result.billingSuspendedAt, null);
  assert.equal(result.billingResumedAt, '2026-11-27T11:00:00.000Z');
  assert.equal(result.billingSuspensionHistory.length, 2);
  assert.equal(result.billingSuspensionHistory[1].reason, 'Reprise validée');
});

test('les KPI financiers ignorent les budgets suspendus dans les deux niveaux de regroupement', async () => {
  const dashboard = await readFile(new URL('../src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');
  assert.match(dashboard, /if \(budget\) \{ group\.budgeted\+\+; if \(!isBudgetSuspended\(client\)\) group\.total \+= Number\(budget\.annual_total_ht\)/);
  assert.match(dashboard, /if \(budget\) \{ sub\.budgeted\+\+; if \(!isBudgetSuspended\(client\)\) sub\.total \+= Number\(budget\.annual_total_ht\)/);
  assert.match(dashboard, /previousTotal = prevRows\.filter\(x=>ids\.has\(String\(x\.client\.id\)\) && !isBudgetSuspended\(x\.client\)\)/);
});

test('les deux interfaces imposent un motif à la suspension et à la reprise', async () => {
  const page = await readFile(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
  assert.match(page, /Le motif de suspension du budget est obligatoire/);
  assert.match(page, /Le motif de reprise des honoraires est obligatoire/);
  assert.match(page, /billingSuspensionExpectedResumeDate/);
});
