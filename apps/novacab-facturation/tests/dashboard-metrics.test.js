import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDashboardMetrics, filterInvoices, invoiceMissionCategories, MISSION_FAMILIES } from '../src/billing/dashboardMetrics.js';

const invoice = (id, overrides = {}) => ({
  id, client_id: 'c1', issue_date: '2026-03-15', due_date: '2026-04-15', status: 'issued',
  client_snapshot: { name: 'DAVIDSEN' }, totals: { ht: 100, vat: 20, ttc: 120 }, paid_amount: 20,
  lines: [{ category: 'Expertise comptable', source_mission: 'EC', designation: 'Bilan', total_ht: 100 }],
  ...overrides
});

test('dashboard computes turnover net of credits, collected receipts, outstanding and overdue', () => {
  const invoices = [
    invoice('i1'),
    invoice('i2', { id: 'i2', issue_date: '2026-03-20', due_date: '2026-03-25', totals: { ht: 50, vat: 10, ttc: 60 }, paid_amount: 0, lines: [{ category: 'Gestion', source_mission: 'GEST', total_ht: 50 }] }),
    invoice('av1', { id: 'av1', status: 'credited', source_metadata: { document_type: 'credit_note', source_invoice_id: 'i1' }, totals: { ht: 10, vat: 2, ttc: 12 }, lines: [{ category: 'Expertise comptable', source_mission: 'EC', total_ht: 10 }] }),
    invoice('draft', { id: 'draft', status: 'draft' })
  ];
  const metrics = buildDashboardMetrics({ invoices, receipts: [{ receipt_date: '2026-03-18', amount: 20 }], from: '2026-01-01', to: '2026-12-31', today: '2026-12-19' });
  assert.equal(metrics.turnoverHT, 140);
  assert.equal(metrics.turnoverTTC, 168);
  assert.equal(metrics.collected, 20);
  assert.equal(metrics.outstanding, 148);
  assert.equal(metrics.overdue, 148);
  assert.equal(metrics.overdueCount, 2);
});

test('invoice filters select client and mission without changing source documents', () => {
  const invoices = [invoice('a'), invoice('b', { id: 'b', client_id: 'c2', client_snapshot: { name: 'AUTRE' }, lines: [{ source_mission: 'GEST', category: 'Gestion' }] })];
  assert.equal(filterInvoices(invoices, { clientId: 'c2' })[0].id, 'b');
  assert.equal(filterInvoices(invoices, { mission: 'Gestion' })[0].id, 'b');
  assert.equal(invoiceMissionCategories(invoices[0])[0], 'Expertise comptable');
  assert.equal(MISSION_FAMILIES.length, 10);
});
