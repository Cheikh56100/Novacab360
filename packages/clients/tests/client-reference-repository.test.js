import test from 'node:test';
import assert from 'node:assert/strict';
import { loadClientReference, saveClientProfile, loadClientAssignmentHistory, loadClientTeamAssignments } from '../src/clientReferenceRepository.js';

function queryBuilder(result, calls) {
  const q = {
    select(value) { calls.push(['select', value]); return this; },
    eq(key, value) { calls.push(['eq', key, value]); return this; },
    maybeSingle() { return Promise.resolve(result); },
    single() { return Promise.resolve(result); },
    order(key, options) { calls.push(['order', key, options]); return this; },
    limit(value) { calls.push(['limit', value]); return Promise.resolve(result); },
    upsert(row, options) { calls.push(['upsert', row, options]); return this; },
  };
  return q;
}

test('charge le client et son profil dans le même portefeuille', async () => {
  const calls = [];
  const supabase = { from(table) {
    calls.push(['from', table]);
    return table === 'clients'
      ? queryBuilder({ data: { id: 'c1', portefeuille_id: 'p1', data: { nom: 'ACME', siren: '123456789' } }, error: null }, calls)
      : queryBuilder({ data: { id: 'profile1', legal: { city: 'Paris' }, contacts: [] }, error: null }, calls);
  } };
  const result = await loadClientReference(supabase, 'c1', 'p1');
  assert.equal(result.identity.name, 'ACME');
  assert.equal(result.identity.city, 'Paris');
  assert.ok(calls.some(call => call[0] === 'eq' && call[1] === 'portefeuille_id' && call[2] === 'p1'));
});

test('enregistre uniquement les sections de profil autorisées avec l’utilisateur connecté', async () => {
  const calls = [];
  const saved = { id: 'profile1', contacts: [{ name: 'A' }] };
  const supabase = { from(table) { assert.equal(table, 'pilotage_client_profiles'); return queryBuilder({ data: saved, error: null }, calls); } };
  const result = await saveClientProfile(supabase, { clientId: 'c1', portefeuilleId: 'p1', userId: 'u1', patch: { contacts: [{ name: 'A' }] } });
  assert.equal(result.id, 'profile1');
  const row = calls.find(call => call[0] === 'upsert')[1];
  assert.equal(row.updated_by, 'u1');
  assert.equal(row.client_id, 'c1');
  assert.equal('id' in row, false);
});

test('charge l’historique d’affectation avec un plafond de 500 lignes', async () => {
  const calls = [];
  const rows = [{ id: 'h1', assignment_key: 'collaborateur_id' }];
  const supabase = { from(table) { assert.equal(table, 'pilotage_client_assignment_history'); return queryBuilder({ data: rows, error: null }, calls); } };
  assert.deepEqual(await loadClientAssignmentHistory(supabase, 'c1', 'p1', 900), rows);
  assert.ok(calls.some(call => call[0] === 'limit' && call[1] === 500));
});

test('charge les quatre affectations à partir du dossier filtré par portefeuille', async () => {
  const calls = [];
  const supabase = { from(table) { assert.equal(table, 'clients'); return queryBuilder({ data: { id: 'c1', portefeuille_id: 'p1', data: { collaborateur_id: 'm1', collab: 'Camille' } }, error: null }, calls); } };
  const result = await loadClientTeamAssignments(supabase, 'c1', 'p1');
  assert.equal(result.collaborateur_id.memberId, 'm1');
  assert.equal(result.collaborateur_id.memberName, 'Camille');
  assert.ok(calls.some(call => call[0] === 'eq' && call[1] === 'id' && call[2] === 'c1'));
});
