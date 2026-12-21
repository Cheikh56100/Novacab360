import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClientProfitability } from '../src/strategic/clientProfitability.js';

const clients = [{ id: 'c1', raisonSociale: 'Client 1' }, { id: 'c2', nom: 'Client 2' }];
const budgets = [{ client_id: 'c1', budget_year: 2026, annual_total_ht: 12000 }];
const invoices = [
  { client_id: 'c1', status: 'issued', issue_date: '2026-03-01', totals: { ht: 5000 } },
  { client_id: 'c1', status: 'draft', issue_date: '2026-04-01', totals: { ht: 9000 } },
  { client_id: 'c1', status: 'cancelled', issue_date: '2026-05-01', totals: { ht: 3000 } },
  { client_id: 'c1', status: 'issued', issue_date: '2025-12-31', totals: { ht: 2000 } },
];
const receipts = [{ client_id: 'c1', receipt_date: '2026-06-01', amount: 2500 }];
const timeEntries = [
  { client_id: 'c1', team_member_id: 'm1', work_date: '2026-02-01', duration_minutes: 120, status: 'validated' },
  { client_id: 'c1', team_member_id: 'm1', work_date: '2026-02-02', duration_minutes: 60, status: 'draft' },
];

test('consolide factures émises HT et encaissements séparément, sans brouillons ni annulations', () => {
  const [row] = buildClientProfitability({ clients: [clients[0]], budgets, invoices, receipts, timeEntries, year: 2026 });
  assert.equal(row.invoicedHt, 5000);
  assert.equal(row.collected, 2500);
  assert.equal(row.budgetHt, 12000);
  assert.equal(row.budgetVariance, -7000);
});

test('ne chiffre pas une marge si le temps productif annuel du collaborateur est absent', () => {
  const [row] = buildClientProfitability({ clients: [clients[0]], budgets, invoices, receipts, timeEntries, year: 2026, collaboratorCosts: [{ team_member_id: 'm1', annual_employer_cost: 42000 }] });
  assert.equal(row.validatedMinutes, 120);
  assert.equal(row.productionCost, null);
  assert.equal(row.grossMargin, null);
  assert.equal(row.missingTimeCost, true);
});

test('calcule le coût de production uniquement à partir des temps validés et du coût horaire configuré', () => {
  const [row] = buildClientProfitability({ clients: [clients[0]], budgets, invoices, receipts, timeEntries, year: 2026, collaboratorCosts: [{ team_member_id: 'm1', annual_employer_cost: 42000, annual_productive_hours: 1400 }] });
  assert.equal(row.productionCost, 60);
  assert.equal(row.grossMargin, 4940);
  assert.equal(row.missingTimeCost, false);
});

test('signale les budgets absents sans les transformer en zéro', () => {
  const [, row] = buildClientProfitability({ clients, budgets, invoices, receipts, timeEntries, year: 2026 });
  assert.equal(row.budgetHt, null);
  assert.equal(row.missingBudget, true);
  assert.equal(row.budgetVariance, null);
});

test('ne présente pas une marge comme calculée en l’absence de temps validé', () => {
  const [row] = buildClientProfitability({ clients: [clients[0]], budgets, invoices, receipts, timeEntries: [], collaboratorCosts: [{ team_member_id: 'm1', annual_employer_cost: 42000, annual_productive_hours: 1400 }], year: 2026 });
  assert.equal(row.productionCost, null);
  assert.equal(row.grossMargin, null);
  assert.equal(row.missingTimeData, true);
});

test('déduit les avoirs émis du chiffre d’affaires HT sans exclure les factures normales', () => {
  const invoicesWithCredit = [
    { client_id: 'c1', status: 'issued', issue_date: '2026-03-01', totals: { ht: 5000 } },
    { client_id: 'c1', status: 'credited', issue_date: '2026-04-01', totals: { ht: 800 }, source_metadata: { document_type: 'credit_note' } },
    { client_id: 'c1', status: 'cancelled', issue_date: '2026-05-01', totals: { ht: 3000 } },
  ];
  const [row] = buildClientProfitability({ clients: [clients[0]], budgets, invoices: invoicesWithCredit, year: 2026 });
  assert.equal(row.invoicedHt, 4200);
});
