import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
test('la fiche Process enregistre dossier et profil via la RPC versionnée', () => {
  const source = read('../src/clients/ClientProfilePage.jsx');
  assert.match(source, /rpc\('novacab_sync_client_profile'/);
  assert.match(source, /p_expected_version:Number\(clientRow\.sync_version/);
  assert.match(source, /p_client_data_patch:clientDataPatch/);
  assert.doesNotMatch(source, /from\('clients'\)\.update\(\{data:clientData\}\)/);
  assert.doesNotMatch(source, /from\('pilotage_client_profiles'\)\.upsert\(payload/);
});
test('la migration de durcissement contrôle version, fusion et champs sensibles', () => {
  const sql = read('../supabase/migrations/20270208_novacab_sync_concurrency_permissions.sql');
  assert.match(sql, /security invoker/i);
  assert.match(sql, /sync_version bigint/i);
  assert.match(sql, /p_expected_version bigint/i);
  assert.match(sql, /errcode = '40001'/i);
  assert.match(sql, /novacab_jsonb_merge_patch/i);
  assert.match(sql, /archiveDossier/);
  assert.match(sql, /pilotage_can_access_client_data/i);
});
test('Process recharge le référentiel sur tous les événements clients', () => {
  const source = read('../src/main.jsx');
  assert.match(source, /table:'clients',filter:`portefeuille_id=eq\.\$\{String\(portefeuilleId\)\}`/);
  assert.match(source, /event:'DELETE',schema:'public',table:'clients'/);
  assert.match(source, /\.subscribe\(\)/);
  assert.match(source, /clearTimeout\(timer\)/);
  assert.match(source, /removeChannel\(channel\)/);
  assert.match(source, /,400\)/);
  assert.match(source, /loadNovacabReferenceData\(userId\)/);
});
