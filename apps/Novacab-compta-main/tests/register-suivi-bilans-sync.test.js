import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/process-migrations-reference/20261203_process_sync_clients_suivi_bilans.sql', import.meta.url), 'utf8');

test('Compta synchronise les clients du portefeuille avant de charger le suivi bilans', () => {
  const rpc = page.indexOf("supabase.rpc('pilotage_sync_suivi_bilans_clients')");
  const fetch = page.indexOf('listBilans(portfolio)', rpc);
  assert.notEqual(rpc, -1);
  assert.notEqual(fetch, -1);
  assert.ok(rpc < fetch);
});

test('la migration référence le registre clients et crée le rattachement au suivi', () => {
  assert.match(migration, /from public\.clients c/i);
  assert.match(migration, /insert into public\.pilotage_depots_bilans/i);
  assert.match(migration, /pilotage_clients_ensure_suivi_bilan/i);
  assert.match(migration, /on conflict do nothing/i);
});
