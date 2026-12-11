import test from 'node:test';
import assert from 'node:assert/strict';
import { createBudgetServicesRepository } from '../src/budgetServicesRepository.js';

function fakeSupabase({ data = [], error = null, rpcData = 'service-id', rpcError = null } = {}) {
  const calls = [];
  const query = {
    select(value) { calls.push(['select', value]); return this; },
    eq(key, value) { calls.push(['eq', key, value]); return this; },
    order(key, value) { calls.push(['order', key, value]); return Promise.resolve({ data, error }); },
  };
  return {
    calls,
    from(table) { calls.push(['from', table]); return query; },
    async rpc(name, args) { calls.push(['rpc', name, args]); return { data: rpcData, error: rpcError }; },
  };
}

test('le dépôt lit les versions dans le périmètre du portefeuille et du client', async () => {
  const client = fakeSupabase({ data: [{ id: 'v1' }] });
  const repo = createBudgetServicesRepository(() => client);
  assert.deepEqual(await repo.listBudgetServices('p1', 'c1'), [{ id: 'v1' }]);
  assert.deepEqual(client.calls.slice(0, 4), [
    ['from', 'process_client_budget_services'],
    ['select', 'id,portefeuille_id,client_id,service_code,billing_frequency,quantity,unit_price_ht,effective_from,effective_to,created_by,created_at'],
    ['eq', 'portefeuille_id', 'p1'],
    ['eq', 'client_id', 'c1'],
  ]);
});

test('le dépôt impose la date d’effet et appelle la RPC transactionnelle', async () => {
  const client = fakeSupabase({ rpcData: 'new-version' });
  const repo = createBudgetServicesRepository(client);
  await assert.rejects(() => repo.setBudgetService({ clientId: 'c1', serviceCode: 'paie', quantity: 3, unitPriceHt: 30 }), /date d’effet/);
  assert.equal(await repo.setBudgetService({ clientId: 'c1', serviceCode: 'paie', quantity: '3', unitPriceHt: '30', effectiveDate: '2027-01-01' }), 'new-version');
  const call = client.calls.find(item => item[0] === 'rpc');
  assert.equal(call[1], 'process_set_client_budget_service');
  assert.deepEqual(call[2], {
    p_client_id: 'c1', p_service_code: 'paie', p_quantity: 3, p_unit_price_ht: 30,
    p_effective_date: '2027-01-01', p_active: true,
  });
});

test('le dépôt rejette les codes de prestation inconnus et les années invalides', async () => {
  const client = fakeSupabase();
  const repo = createBudgetServicesRepository(client);
  await assert.rejects(() => repo.setBudgetService({ clientId: 'c1', serviceCode: 'autre', effectiveDate: '2027-01-01' }), /inconnue/);
  await assert.rejects(() => repo.getAnnualBudgetServices(1800, 'p1'), /Année budgétaire invalide/);
  assert.equal(client.calls.some(item => item[0] === 'rpc'), false);
});

test('le dépôt retourne les résultats du calcul annuel serveur', async () => {
  const expected = [{ client_id: 'c1', service_code: 'paie', annual_ht: 420 }];
  const client = fakeSupabase({ rpcData: expected });
  const repo = createBudgetServicesRepository(client);
  assert.deepEqual(await repo.getAnnualBudgetServices(2026, 'p1'), expected);
  assert.deepEqual(client.calls[0], ['rpc', 'process_client_budget_service_annual', { p_budget_year: 2026, p_portefeuille_id: 'p1' }]);
});
