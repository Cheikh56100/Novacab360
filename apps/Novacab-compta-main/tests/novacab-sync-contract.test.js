import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
test('les écritures client Compta utilisent la RPC versionnée et des patchs', () => {
  const source = read('../src/main.jsx');
  assert.ok((source.match(/rpc\('novacab_sync_client_profile'/g) || []).length >= 2);
  assert.match(source, /p_expected_version:Number\(current\.sync_version/);
  assert.match(source, /p_client_data_patch:patch/);
  assert.match(source, /table:'clients',filter:`portefeuille_id=eq\.\$\{String\(portefeuilleId\)\}`/);
  assert.match(source, /event:'DELETE',schema:'public',table:'clients'/);
  assert.match(source, /\.subscribe\(\)/);
  assert.match(source, /clearTimeout\(timer\)/);
  assert.match(source, /removeChannel\(channel\)/);
  assert.match(source, /,400\)/);
});
test('la migration de durcissement utilise SECURITY INVOKER, la version et les contrôles d’accès', () => {
  const sql = read('../supabase/process-migrations-reference/20270208_novacab_sync_concurrency_permissions.sql');
  assert.match(sql, /security invoker/i);
  assert.match(sql, /auth\.uid\(\)/i);
  assert.match(sql, /p_expected_version bigint/i);
  assert.match(sql, /pilotage_can_access_client_data/i);
  assert.match(sql, /Modification non autorisée du champ sensible/i);
  assert.match(sql, /novacab_jsonb_merge_patch/i);
});
test('la passerelle Compta charge la version de synchronisation', () => {
  const source = read('../src/main.jsx');
  assert.match(source, /portefeuille_id,sync_version,raw_data:data/);
});
