import test from 'node:test';
import assert from 'node:assert/strict';
import { watchSupabaseSession } from '../src/session.js';

test('watchSupabaseSession publishes initial session, readiness and auth events, then unsubscribes', async () => {
  let listener; let unsubscribed = false;
  const calls = [];
  const supabase = { auth: {
    onAuthStateChange(fn) { listener = fn; return { data: { subscription: { unsubscribe() { unsubscribed = true; } } } }; },
    async getSession() { return { data: { session: { user: { id: 'u1' } } } }; },
  } };
  const cleanup = watchSupabaseSession(supabase, { onSession: (session,event) => calls.push([session?.user?.id ?? null,event]), onReady: () => calls.push(['ready']) });
  await new Promise(resolve => setImmediate(resolve));
  listener('SIGNED_OUT', null);
  cleanup();
  listener('SIGNED_IN', { user: { id: 'u2' } });
  assert.deepEqual(calls, [['u1','INITIAL_SESSION'],['ready'],[null,'SIGNED_OUT']]);
  assert.equal(unsubscribed, true);
});

test('watchSupabaseSession handles a missing client', () => {
  let ready = false;
  const cleanup = watchSupabaseSession(null, { onReady: () => { ready = true; } });
  cleanup();
  assert.equal(ready, true);
});
