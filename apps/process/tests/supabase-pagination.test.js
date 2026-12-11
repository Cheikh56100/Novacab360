import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchAllPages } from '../src/utils/fetchAllPages.js';

test('pagination Supabase : récupère toutes les pages sans perte ni répétition', async () => {
  const calls = [];
  const source = Array.from({ length: 2501 }, (_, i) => ({ id: i + 1 }));
  const rows = await fetchAllPages(() => ({
    range: async (from, to) => { calls.push([from, to]); return { data: source.slice(from, to + 1), error: null }; },
  }));
  assert.equal(rows.length, 2501);
  assert.equal(rows[0].id, 1);
  assert.equal(rows.at(-1).id, 2501);
  assert.deepEqual(calls, [[0, 999], [1000, 1999], [2000, 2999]]);
});

test('pagination Supabase : remonte les erreurs au composant appelant', async () => {
  const expected = new Error('permission denied');
  await assert.rejects(fetchAllPages(() => ({ range: async () => ({ data: null, error: expected }) })), expected);
});
