import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveVatBillingRate, buildBillingSuspensionUpdate } from '../src/clients/clientBillingRules.js';
import { calculateInitialClientBudget } from '../src/clients/clientBudgetCalculations.js';

test('le taux facturé explicite est indépendant du régime déclaratif', () => {
  assert.equal(resolveVatBillingRate({ vatRegime: 'CA3', vatBillingRate: '10' }), 0.1);
  assert.equal(resolveVatBillingRate({ vatRegime: 'Franchise en base', vatBillingRate: '20' }), 0.2);
  assert.equal(resolveVatBillingRate({ vatRegime: 'CA12', vatBillingRate: '0' }), 0);
});

test('les anciens dossiers conservent leur comportement TVA historique tant que le taux explicite est absent', () => {
  assert.equal(resolveVatBillingRate({ vatRegime: 'Franchise en base' }), 0);
  assert.equal(resolveVatBillingRate({ vatRegime: 'CA3' }), 0.2);
});

test('le budget initial applique le taux facturé explicite', () => {
  const result = calculateInitialClientBudget({ accountingHt: 100, vatRegime: 'CA3', vatBillingRate: '10' });
  assert.equal(result.annualTotalHt, 1200);
  assert.equal(result.annualTotalTtc, 1320);
});

test('une suspension crée un événement d’historique et mémorise sa reprise prévisionnelle', () => {
  const result = buildBillingSuspensionUpdate({}, { billingSuspended: true, billingSuspensionReason: 'Pause convenue', billingSuspensionExpectedResumeDate: '2027-03-01' }, 'user-a', '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspended, true);
  assert.equal(result.billingSuspendedAt, '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspensionExpectedResumeDate, '2027-03-01');
  assert.equal(result.billingSuspensionHistory.length, 1);
  assert.equal(result.billingSuspensionHistory[0].event, 'suspension');
});

test('la reprise conserve l’historique et date la reprise effective', () => {
  const current = { billingSuspended: true, billingSuspendedAt: '2026-10-01T00:00:00.000Z', billingSuspensionHistory: [{ event: 'suspension' }] };
  const result = buildBillingSuspensionUpdate(current, { billingSuspended: false, billingResumeReason: 'Reprise validée par le client' }, 'user-b', '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspended, false);
  assert.equal(result.billingSuspendedAt, null);
  assert.equal(result.billingResumedAt, '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspensionHistory.length, 2);
  assert.equal(result.billingSuspensionHistory[1].event, 'reprise');
  assert.equal(result.billingSuspensionHistory[1].reason, 'Reprise validée par le client');
  assert.equal(result.billingResumeReason, 'Reprise validée par le client');
});

test('une mise à jour de suspension conserve la date initiale et journalise la modification', () => {
  const current = { billingSuspended: true, billingSuspendedAt: '2026-10-01T00:00:00.000Z', billingSuspendedBy: 'user-a', billingSuspensionReason: 'Attente de pièces', billingSuspensionExpectedResumeDate: '2027-01-01', billingSuspensionHistory: [{ event: 'suspension' }] };
  const result = buildBillingSuspensionUpdate(current, { billingSuspended: true, billingSuspensionReason: 'Attente de règlement', billingSuspensionExpectedResumeDate: '2027-02-01' }, 'user-b', '2026-11-27T11:00:00.000Z');
  assert.equal(result.billingSuspendedAt, current.billingSuspendedAt);
  assert.equal(result.billingSuspendedBy, 'user-a');
  assert.equal(result.billingSuspensionHistory.at(-1).event, 'mise_a_jour');
  assert.equal(result.billingSuspensionHistory.at(-1).reason, 'Attente de règlement');
  assert.equal(result.billingSuspensionExpectedResumeDate, '2027-02-01');
});

test('le tableau de bord exclut les budgets suspendus des totaux historiques et des moyennes', async () => {
  const { readFile } = await import('node:fs/promises');
  const dashboard = await readFile(new URL('../src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');
  assert.match(dashboard, /previousTotal = prevRows\.filter\(x=>ids\.has\(String\(x\.client\.id\)\) && !isBudgetSuspended\(x\.client\)\)/);
  assert.match(dashboard, /budgetAmountCount = comparison\.filter\(\(\{client,budget\}\) => !isBudgetSuspended\(client\)/);
  assert.match(dashboard, /if \(budget\) \{ group\.budgeted\+\+; if \(!isBudgetSuspended\(client\)\) group\.total \+= Number\(budget\.annual_total_ht\)/);
});

test('la migration stocke séparément le taux de TVA facturé et le reprend à la création du client', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../supabase/migrations/20270123_pilotage_separate_vat_billing_rate.sql', import.meta.url), 'utf8');
  assert.match(migration, /add column if not exists vat_billing_rate numeric\(5,2\)/i);
  assert.match(migration, /update public\.ldm_prospects[\s\S]*?like '%franchise%'[\s\S]*?then 0[\s\S]*?else 20/i);
  assert.match(migration, /'tauxTvaFacture',coalesce\(v_prospect\.vat_billing_rate,20\)/);
  assert.match(migration, /v_vat_rate := coalesce\(v_prospect\.vat_billing_rate,20\) \/ 100\.0/);
});

test('les totaux KPI par responsable et collaborateur excluent les budgets suspendus', async () => {
  const { readFile } = await import('node:fs/promises');
  const dashboard = await readFile(new URL('../src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');
  assert.match(dashboard, /group\.budgeted\+\+; if \(!isBudgetSuspended\(client\)\) group\.total \+= Number\(budget\.annual_total_ht\)/);
  assert.match(dashboard, /sub\.budgeted\+\+; if \(!isBudgetSuspended\(client\)\) sub\.total \+= Number\(budget\.annual_total_ht\)/);
});
