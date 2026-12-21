import test from 'node:test';
import assert from 'node:assert/strict';
import { createTimeRepository } from '../src/repository.js';

function makeSupabase() {
  const calls = [];
  const supabase = {
    from(table) {
      const query = {
        table,
        select(...args) { calls.push([table, 'select', ...args]); return query; },
        eq(...args) { calls.push([table, 'eq', ...args]); return query; },
        gte(...args) { calls.push([table, 'gte', ...args]); return query; },
        lte(...args) { calls.push([table, 'lte', ...args]); return query; },
        order(...args) { calls.push([table, 'order', ...args]); return query; },
        maybeSingle() { calls.push([table, 'maybeSingle']); return Promise.resolve({ data: null, error: null }); },
        insert(payload) { calls.push([table, 'insert', payload]); return query; },
        upsert(payload, options) { calls.push([table, 'upsert', payload, options]); return query; },
        delete() { calls.push([table, 'delete']); return query; },
        single() { return Promise.resolve({ data: { ok: true }, error: null }); },
        then(resolve, reject) { return Promise.resolve({ data: [], error: null }).then(resolve, reject); }
      };
      return query;
    }
  };
  return { supabase, calls };
}

test('repository refuses week reads without an explicit portfolio', async () => {
  const { supabase } = makeSupabase();
  const repo = createTimeRepository(supabase);
  await assert.rejects(() => repo.loadWeek('2026-12-14'), /Portefeuille actif requis/);
});

test('week reads scope entries, absences and validation to the active portfolio', async () => {
  const { supabase, calls } = makeSupabase();
  const repo = createTimeRepository(supabase);
  await repo.loadWeek('2026-12-14', 'cabinet-A');
  for (const table of ['novacab_time_entries', 'novacab_time_absences', 'novacab_time_week_validations']) {
    assert.ok(calls.some(call => call[0] === table && call[1] === 'eq' && call[2] === 'portefeuille_id' && call[3] === 'cabinet-A'));
  }
});

test('delete operations and invalidation are scoped to the active portfolio', async () => {
  const { supabase, calls } = makeSupabase();
  const repo = createTimeRepository(supabase);
  await repo.deleteEntry('entry-1', 'cabinet-A');
  await repo.deleteAbsence('absence-1', 'cabinet-A');
  await repo.invalidateWeek('2026-12-14', 'cabinet-A');
  for (const table of ['novacab_time_entries', 'novacab_time_absences', 'novacab_time_week_validations']) {
    assert.ok(calls.some(call => call[0] === table && call[1] === 'eq' && call[2] === 'portefeuille_id' && call[3] === 'cabinet-A'));
  }
});

test('weekly validation upsert uses owner, portfolio and week conflict key', async () => {
  const { supabase, calls } = makeSupabase();
  const repo = createTimeRepository(supabase);
  await repo.validateWeek('2026-12-14', { worked: 2100, expected: 2100, complete: true }, 'cabinet-A');
  const upsert = calls.find(call => call[1] === 'upsert');
  assert.equal(upsert[3].onConflict, 'owner_id,portefeuille_id,week_start');
  assert.equal(upsert[2].portefeuille_id, 'cabinet-A');
});

test('inserts require and persist an explicit portfolio', async () => {
  const { supabase, calls } = makeSupabase();
  const repo = createTimeRepository(supabase);
  await assert.rejects(() => repo.addAbsence({ absence_date: '2026-12-14', absence_type: 'rtt', duration_minutes: 60 }), /Portefeuille actif requis/);
  await repo.addAbsence({ portefeuille_id: 'cabinet-A', absence_date: '2026-12-14', absence_type: 'rtt', duration_minutes: 60 });
  const insert = calls.find(call => call[1] === 'insert');
  assert.equal(insert[2].portefeuille_id, 'cabinet-A');
});
