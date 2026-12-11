import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261203_process_sync_clients_suivi_bilans.sql', import.meta.url), 'utf8');
const api = readFileSync(new URL('../src/bilans/bilansApi.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');

test('le suivi peut réintégrer les clients du portefeuille manquants sans écraser les fiches existantes', () => {
  assert.match(migration, /pilotage_sync_suivi_bilans_clients/);
  assert.match(migration, /from public\.clients c/);
  assert.match(migration, /on conflict do nothing/i);
  assert.match(migration, /v_actor\.portefeuille_id::text/);
});

test('les nouveaux clients et les modifications du référentiel créent le rattachement au suivi', () => {
  assert.match(migration, /after insert or update of portefeuille_id, data on public\.clients/i);
  assert.match(migration, /pilotage_ensure_suivi_bilan_for_client/);
});

test('le suivi synchronise le registre avant de charger ses dossiers', () => {
  assert.match(api, /rpc\('pilotage_sync_suivi_bilans_clients'\)/);
  assert.match(page, /await syncBilanClients\(\);const \[dossiers,history\]/);
});
