import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const migration = fs.readFileSync(new URL('../supabase/migrations/20261129170300_novacab_lot04_lcbft_confidential_audit.sql', import.meta.url), 'utf8');
const panel = fs.readFileSync(new URL('../src/lcbft/ConfidentialDeclarationsPanel.jsx', import.meta.url), 'utf8');
test('lecture des déclarations et de leur historique exclusivement par RPC auditée', () => {
  assert.match(migration, /lcbft_list_confidential_declarations/);
  assert.match(migration, /lcbft_list_confidential_declaration_history/);
  assert.match(panel, /lcbft_list_confidential_declarations/);
  assert.match(panel, /lcbft_list_confidential_declaration_history/);
  assert.doesNotMatch(panel, /from\('lcbft_confidential_declarations'\)/);
  assert.doesNotMatch(panel, /from\('lcbft_confidential_declaration_history'\)/);
});
test('UPDATE conserve les rattachements immuables et les snapshots sont en liste blanche', () => {
  assert.match(migration, /NEW\.case_id IS DISTINCT FROM OLD\.case_id/);
  assert.match(migration, /pg_catalog\.jsonb_build_object/);
  assert.doesNotMatch(migration, /'restricted_note',\s*NEW\.restricted_note/);
  assert.doesNotMatch(migration, /'secure_vault_reference',\s*NEW\.secure_vault_reference/);
});
test('aucun droit SELECT direct sur les tables confidentielles', () => {
  assert.match(migration, /REVOKE ALL ON TABLE public\.lcbft_confidential_declarations FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.lcbft_confidential_declaration_history FROM PUBLIC, anon, authenticated/);
});
