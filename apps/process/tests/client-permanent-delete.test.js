import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20270126_process_client_permanent_delete_four_eyes.sql', import.meta.url), 'utf8');
const deletionEngine = readFileSync(new URL('../supabase/migrations/20270103_pilotage_client_delete_archive_process_dependencies.sql', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');

test('suppression définitive : RPC authentifiée, rôle habilité et contrôle portefeuille', () => {
  assert.match(migration, /SECURITY DEFINER/);
  assert.match(migration, /auth\.uid\(\) is null/);
  assert.match(migration, /expert','associe','admin','super_admin/);
  assert.match(migration, /public\.is_super_admin\(\)/);
  assert.match(migration, /pilotage_request_client_permanent_deletion/);
  assert.match(migration, /pilotage_approve_client_permanent_deletion/);
});

test('suppression définitive : bloque toute dépendance client_id et journalise avant suppression', () => {
  assert.match(deletionEngine, /att\.attname = 'client_id'/);
  assert.match(deletionEngine, /if jsonb_array_length\(v_blockers\) > 0 then/);
  assert.match(migration, /pilotage_client_deletion_audit/);
  assert.ok(deletionEngine.indexOf('insert into public.pilotage_client_deletion_audit') < deletionEngine.indexOf('delete from public.clients'));
});

test('interface : bouton de suppression définitive et double confirmation nominative', () => {
  assert.match(profile, /Demander la suppression définitive/);
  assert.match(app, /pilotage_request_client_permanent_deletion/);
  assert.match(app, /window\.prompt/);
  assert.match(app, /onDeleteClient=\{deleteNovacabClient\}/);
});


test('confirmation nominative : utilise le nom canonique de la RPC, avec repli sur la référence', () => {
  const mapping = readFileSync(new URL('../../../packages/clients/src/novacabClientMapping.js', import.meta.url), 'utf8');
  const adapter = readFileSync(new URL('../src/novacabMapping.js', import.meta.url), 'utf8');
  assert.match(mapping, /normalized\.confirmationName = nom \|\| String\(row\.id \|\| ''\)\.trim\(\)/);
  assert.match(adapter, /includeProcessFields: true/);
  assert.match(app, /client\.confirmationName \|\| client\.nom \|\| String\(client\.id\)/);
});
