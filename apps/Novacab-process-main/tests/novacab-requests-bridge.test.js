import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Charge administrationWorkflow.js sans Supabase (import remplacé par un faux client).
async function load(fake = {}) {
  const validation = fs.readFileSync('src/administration/requestValidation.js', 'utf8');
  const src = fs.readFileSync('src/administrationWorkflow.js', 'utf8')
    .replace("import { supabase } from './supabase';", `const supabase = { from: (...a) => globalThis.__fakeSupabase.from(...a) };`)
    .replace("import { validateAdminRequestPatch } from './administration/requestValidation';", validation);
  globalThis.__fakeSupabase = fake;
  return import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
}
const row = (o = {}) => ({ id: 'u1', portefeuille_id: 'p1', client_id: 'c1', created_by: 'x', type: 'resiliation', title: 'Nouvelle résiliation à traiter', description: 'SCI — préparez la sortie', priority: 'urgente', status: 'a_traiter', metadata: {}, due_at: '2026-11-14T08:00:00Z', created_at: '2026-11-13T10:00:00Z', ...o });

test('une demande Novacab est convertie au format Process avec checklist de sortie pour les résiliations', async () => {
  const { normalizeNovacabRequest } = await load();
  const r = normalizeNovacabRequest(row());
  assert.equal(r.id, 'nov:u1'); assert.equal(r.source, 'novacab'); assert.equal(r.native_id, 'u1');
  assert.equal(r.due_at, '2026-11-14'); assert.equal(r.checklist.length, 10);
  assert.equal(normalizeNovacabRequest(row({ priority: 'normal', type: 'autre' })).priority, 'normale');
  assert.equal(normalizeNovacabRequest(row({ type: 'demande_lettre' })).checklist.length, 0);
});

test('le traitement Process (checklist, compte rendu, réserves) est relu depuis metadata.process', async () => {
  const { normalizeNovacabRequest } = await load();
  const r = normalizeNovacabRequest(row({ status: 'termine', metadata: { keep: 1, process: { checklist: [{ id: 'a', label: 'A', done: true }], close_note: 'ok', reserves: true } } }));
  assert.equal(r.status, 'termine_avec_reserves'); assert.equal(r.close_note, 'ok'); assert.equal(r.checklist[0].done, true);
});

test('la mise à jour d’une demande Novacab conserve les métadonnées mais interdit la clôture non sécurisée', async () => {
  let call;
  const chain = { update(p) { call = { p }; return chain; }, eq(k, v) { call.where = [k, v]; return chain; }, select() { return chain; }, single: async () => ({ data: row({ status: 'en_cours', metadata: call.p.metadata }), error: null }) };
  const { normalizeNovacabRequest, updateAdminRequest } = await load({ from: (t) => { call = { t }; return chain; } });
  const req = normalizeNovacabRequest(row({ metadata: { keep: 1 } }));
  await assert.rejects(() => updateAdminRequest(req, { status: 'termine_avec_reserves', assigned_to: 'moi', checklist: req.checklist, close_note: 'reste EBICS' }), /double validation sécuris/);
  assert.equal(call, undefined, 'aucune écriture ne doit atteindre Supabase lors d’une clôture bloquée');
  const out = await updateAdminRequest(req, { status: 'en_cours', assigned_to: 'moi', checklist: req.checklist, close_note: 'suivi en cours' });
  assert.equal(call.where[1], 'u1'); assert.equal(call.p.status, 'en_cours'); assert.equal(call.p.metadata.keep, 1);
  assert.equal(call.p.metadata.process.reserves, false); assert.equal(call.p.metadata.process.close_note, 'suivi en cours');
  assert.equal(out.status, 'en_cours');
});

test('une erreur de lecture Novacab ne bloque pas les demandes Process', async () => {
  const mk = (res) => { const c = { select: () => c, eq: () => c, order: () => c, limit: async () => res }; return c; };
  const { fetchAdminRequestsMerged } = await load({ from: (t) => mk(t === 'administration_requests' ? { data: null, error: { message: 'permission denied' } } : { data: [{ id: 'p', created_at: '2026-11-01' }], error: null }) });
  const out = await fetchAdminRequestsMerged('p1');
  assert.equal(out.rows.length, 1); assert.equal(out.novacabError.message, 'permission denied');
});
