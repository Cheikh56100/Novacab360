import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  expenseAmountForMonth, monthlyEquivalent, receivables, collectionsForecast, clientProfitability,
  buildAlerts, summarize, revenueByMonth, lastMonths,
} from '../src/financeCalculations.js';

const today = new Date('2026-11-16T10:00:00');
const inv = (o) => ({ id: Math.random().toString(36), client_id: 'c1', status: 'issued', issue_date: '2026-11-02', due_date: '2026-12-02', totals: { ht: 100, ttc: 120 }, paid_amount: 0, ...o });

test('les charges sont mensualisées selon leur récurrence et leur période', () => {
  assert.equal(expenseAmountForMonth({ amount_ht: 300, recurrence: 'trimestrielle', start_date: '2026-01-01' }, '2026-11'), 100);
  assert.equal(expenseAmountForMonth({ amount_ht: 1200, recurrence: 'annuelle', start_date: '2026-01-01' }, '2026-11'), 100);
  assert.equal(expenseAmountForMonth({ amount_ht: 500, recurrence: 'ponctuelle', start_date: '2026-10-15' }, '2026-10'), 500);
  assert.equal(expenseAmountForMonth({ amount_ht: 500, recurrence: 'ponctuelle', start_date: '2026-10-15' }, '2026-11'), 0);
  assert.equal(expenseAmountForMonth({ amount_ht: 50, recurrence: 'mensuelle', start_date: '2026-03-01', end_date: '2026-08-31' }, '2026-09'), 0);
  assert.equal(expenseAmountForMonth({ amount_ht: 50, recurrence: 'mensuelle', start_date: '2026-03-01', end_date: '2026-08-31' }, '2026-08'), 50);
  assert.equal(monthlyEquivalent({ amount_ht: 120, recurrence: 'annuelle' }), 10);
});

test('seules les factures émises comptent dans le chiffre d\'affaires, brouillons et annulées exclus', () => {
  const rows = revenueByMonth([inv({}), inv({ status: 'draft' }), inv({ status: 'cancelled' }), inv({ status: 'paid' })], lastMonths(2, today));
  assert.equal(rows[1].value, 200);
});

test('impayés : solde TTC restant et retards', () => {
  const list = [inv({ paid_amount: 20, due_date: '2026-10-01' }), inv({ status: 'paid', paid_amount: 120 }), inv({ status: 'partially_paid', paid_amount: 60, due_date: '2026-12-10' })];
  const r = receivables(list, today);
  assert.equal(r.openTotal, 160);
  assert.equal(r.overdueTotal, 100);
  const f = collectionsForecast(list, today);
  assert.equal(f.months[0].value, 100);
  assert.equal(f.months[1].value, 60);
});

test('rentabilité client : honoraires HT moins coûts directs, moyennés depuis le premier mois', () => {
  const invoices = [inv({ issue_date: '2026-09-05' }), inv({ issue_date: '2026-10-05' }), inv({ issue_date: '2026-11-05' })];
  const expenses = [{ id: 'e1', client_id: 'c1', amount_ht: 150, recurrence: 'mensuelle', start_date: '2026-09-01', status: 'actif' }];
  const [row] = clientProfitability(invoices, expenses, [{ id: 'c1', nom: 'ACME' }], today);
  assert.equal(row.months, 3);
  assert.equal(row.monthlyFees, 100);
  assert.equal(row.monthlyDirect, 150);
  assert.equal(row.margin, -50);
  assert.equal(row.nom, 'ACME');
});

test('alertes : abonnement après sortie, échéance, impayé, marge négative, facturation après clôture', () => {
  const expenses = [
    { id: 'a', label: 'Licence', client_id: 'c1', amount_ht: 150, recurrence: 'mensuelle', start_date: '2026-09-01', status: 'actif', renewal_date: '2026-11-30' },
    { id: 'b', label: 'Ancienne box', client_id: 'c1', amount_ht: 20, recurrence: 'mensuelle', start_date: '2026-01-01', status: 'resilie', cancellation_date: '2026-06-30' },
  ];
  const requests = [{ id: 'r1', type: 'sortie_client', client_id: 'c1', status: 'termine', completed_at: '2026-10-20T10:00:00Z' }];
  const invoices = [inv({ issue_date: '2026-09-05', due_date: '2026-09-30' }), inv({ issued_at: '2026-11-02T08:00:00Z' })];
  const types = buildAlerts({ invoices, expenses, requests, clients: [{ id: 'c1', nom: 'ACME' }], today }).map(a => a.type);
  for (const t of ['abonnement_apres_sortie', 'echeance', 'impayes', 'marge_negative', 'facturation_apres_sortie']) assert.ok(types.includes(t), t);
  assert.equal(types.filter(t => t === 'abonnement_apres_sortie').length, 1, 'un abonnement résilié ne déclenche pas d\'alerte');
});

test('synthèse sans données : tout à zéro, sans erreur', () => {
  const s = summarize({ invoices: [], expenses: [], today });
  assert.equal(s.monthRevenue, 0);
  assert.equal(s.receivables.openTotal, 0);
});

test('migration : RLS réservée aux profils administration/direction, aucune table existante modifiée', () => {
  const sql = fs.readFileSync('supabase/migrations/20261224_process_finance_cockpit.sql', 'utf8');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /process_is_admin\(portefeuille_id\)/);
  assert.match(sql, /revoke all on public\.process_finance_expenses from anon/);
  assert.doesNotMatch(sql, /alter table public\.pilotage_/i);
  assert.doesNotMatch(sql, /(update|delete from|insert into) public\.pilotage_/i);
});

test('le cockpit financier lit les budgets Novacab et exclut les dossiers inactifs', () => {
  const source = fs.readFileSync('src/FinanceCockpit.jsx', 'utf8');
  assert.match(source, /from\('process_client_budgets'\)/);
  assert.match(source, /isExcludedFromCabinetBudget/);
  assert.match(source, /Budget annuel HT \(Novacab\)/);
  assert.match(source, /BudgetSourcePanel budgetRows=\{budgetRows\}/);
  assert.match(source, /Total TTC\/an/);
  assert.match(source, /Les dossiers inactifs, transférés et archivés sont exclus/);
});
