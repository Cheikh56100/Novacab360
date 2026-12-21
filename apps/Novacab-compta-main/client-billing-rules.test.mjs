import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveVatBillingRate, buildBillingSuspensionUpdate } from './src/clients/clientBillingRules.js';
import { calculateInitialClientBudget } from './src/clients/clientBudgetCalculations.js';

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
  const result = buildBillingSuspensionUpdate(current, { billingSuspended: false }, 'user-b', '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspended, false);
  assert.equal(result.billingSuspendedAt, null);
  assert.equal(result.billingResumedAt, '2026-11-27T10:00:00.000Z');
  assert.equal(result.billingSuspensionHistory.length, 2);
  assert.equal(result.billingSuspensionHistory[1].event, 'reprise');
});

test('le taux de TVA facturé est conservé dans les prospects Compta', async () => {
  const { readFile } = await import('node:fs/promises');
  const mapping = await readFile(new URL('../../packages/clients/src/clientProspects.js', import.meta.url), 'utf8');
  const repository = await readFile(new URL('../../packages/clients/src/clientCreationRepository.js', import.meta.url), 'utf8');
  const api = await readFile(new URL('./src/clients/clientCreationApi.js', import.meta.url), 'utf8');
  assert.match(api, /createClientCreationRepository/);
  assert.match(mapping, /vat_billing_rate: data\.vatBillingRate/);
  assert.match(mapping, /vatBillingRate: r\.vat_billing_rate/);
  assert.match(repository, /pilotage_sync_initial_client_budget/);
});

test('le KPI par chef de mission exclut les budgets suspendus comme Process', async () => {
  const { readFile } = await import('node:fs/promises');
  const dashboard = await readFile(new URL('./src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');
  assert.match(dashboard, /if\s*\(budget\)\s*\{\s*group\.budgeted\+\+;\s*if\s*\(!isBudgetSuspended\(client\)\)\s*group\.total\s*\+=\s*Number\(budget\.annual_total_ht\)\s*\|\|\s*0;/);
});

test('les totaux KPI Compta excluent les budgets suspendus au niveau responsable et collaborateur', async () => {
  const { readFile } = await import('node:fs/promises');
  const dashboard = await readFile(new URL('./src/strategic/StrategicDashboard.jsx', import.meta.url), 'utf8');
  assert.match(dashboard, /group\.budgeted\+\+; if \(!isBudgetSuspended\(client\)\) group\.total \+= Number\(budget\.annual_total_ht\)/);
  assert.match(dashboard, /sub\.budgeted\+\+; if \(!isBudgetSuspended\(client\)\) sub\.total \+= Number\(budget\.annual_total_ht\)/);
});
