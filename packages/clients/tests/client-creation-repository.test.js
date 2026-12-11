import test from 'node:test';
import assert from 'node:assert/strict';
import { createClientCreationRepository } from '../src/clientCreationRepository.js';

function fakeSupabase({ rows = [], single = { id: 'new-id' }, rpcResults = {} } = {}) {
  const calls = [];
  const responses = { rows, single };
  const from = table => {
    const state = { table, action: 'select', payload: null };
    const query = {
      select(value) { calls.push(['select', table, value]); return query; },
      order(...args) { calls.push(['order', table, ...args]); return query; },
      limit(value) { calls.push(['limit', table, value]); return query; },
      eq(...args) { calls.push(['eq', table, ...args]); return query; },
      insert(value) { state.action = 'insert'; state.payload = value; calls.push(['insert', table, value]); return query; },
      update(value) { state.action = 'update'; state.payload = value; calls.push(['update', table, value]); return query; },
      single() { return Promise.resolve({ data: responses.single, error: null }); },
      maybeSingle() { return Promise.resolve({ data: responses.settings ?? null, error: null }); },
      then(resolve, reject) { return Promise.resolve({ data: state.action === 'select' ? responses.rows : null, error: null }).then(resolve, reject); },
    };
    return query;
  };
  const rpc = async (name, args) => { calls.push(['rpc', name, args]); return rpcResults[name] || { data: null, error: null }; };
  return { client: { from, rpc }, calls };
}

const defaults = { approverRoles: ['admin'], allowSelfApproval: false };
const fixedNow = '2026-12-10T12:00:00.000Z';

test('les deux applications partagent la lecture et l’écriture des prospects, avec billing_mode optionnel', async () => {
  for (const includeBillingMode of [true, false]) {
    const { client, calls } = fakeSupabase({ rows: [{ id: 'p1', company_name: 'Alpha', billing_mode: 'Annuel' }] });
    const api = createClientCreationRepository({ supabase: client, defaultSettings: defaults, includeBillingMode, now: () => fixedNow });
    const prospects = await api.listProspects();
    assert.equal(prospects[0].name, 'Alpha');
    assert.equal(Object.hasOwn(prospects[0], 'billingMode'), includeBillingMode);
    const id = await api.saveProspect({ data: { name: 'Beta', billingMode: 'Annuel' }, userId: 'u1', portefeuilleId: 'pf1' });
    assert.equal(id, 'new-id');
    const inserted = calls.find(call => call[0] === 'insert')[2];
    assert.equal(inserted.company_name, 'Beta');
    assert.equal(inserted.portefeuille_id, 'pf1');
    assert.equal(inserted.created_by_user_id, 'u1');
    assert.equal(Object.hasOwn(inserted, 'billing_mode'), includeBillingMode);
    assert.equal(inserted.updated_at, fixedNow);
  }
});

test('mise à jour d’un prospect et suppression passent par les opérations attendues', async () => {
  const { client, calls } = fakeSupabase({ rpcResults: { pilotage_delete_prospect: { data: true, error: null } } });
  const api = createClientCreationRepository({ supabase: client, defaultSettings: defaults, now: () => fixedNow });
  assert.equal(await api.saveProspect({ id: 'p2', data: { name: 'Modifié' } }), 'p2');
  assert.equal(calls.some(call => call[0] === 'update' && call[1] === 'ldm_prospects'), true);
  assert.equal(await api.deleteProspect('p2'), true);
  assert.deepEqual(calls.find(call => call[0] === 'rpc'), ['rpc', 'pilotage_delete_prospect', { p_prospect_id: 'p2' }]);
});

test('création du client puis synchronisation du budget conservent l’ordre', async () => {
  const { client, calls } = fakeSupabase({ rpcResults: {
    pilotage_create_client_from_prospect: { data: { id: 'c1' }, error: null },
    pilotage_sync_initial_client_budget: { data: true, error: null },
  } });
  const api = createClientCreationRepository({ supabase: client, defaultSettings: defaults });
  assert.deepEqual(await api.createClientFromProspect('p1'), { id: 'c1' });
  assert.deepEqual(calls.filter(call => call[0] === 'rpc').map(call => call[1]), ['pilotage_create_client_from_prospect', 'pilotage_sync_initial_client_budget']);
});

test('échec de synchronisation du budget signale que le dossier a déjà été créé', async () => {
  const { client } = fakeSupabase({ rpcResults: {
    pilotage_create_client_from_prospect: { data: { id: 'c1' }, error: null },
    pilotage_sync_initial_client_budget: { data: null, error: { message: 'budget indisponible' } },
  } });
  const api = createClientCreationRepository({ supabase: client, defaultSettings: defaults });
  await assert.rejects(() => api.createClientFromProspect('p1'), /dossier client est créé.*budget indisponible/);
});
