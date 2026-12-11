import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const migration = readFileSync(new URL('../supabase/migrations/20261118_pilotage_client_delete_documents_with_folder.sql', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
test('suppression dossier : documents associés supprimés en base et fichiers Storage retournés', () => {
  assert.match(migration, /v_dependency\.table_name <> 'pilotage_client_documents'/);
  assert.match(migration, /delete from public\.pilotage_client_documents/);
  assert.match(migration, /'storage_paths', to_jsonb\(v_document_paths\)/);
  assert.match(app, /pilotage_request_client_permanent_deletion/);
  assert.match(profile, /data\?\.storage_paths/);
  assert.match(profile, /storage\.from\('pilotage-client-documents'\)\.remove\(paths\)/);
});
test('nettoyage Storage après suppression : autorisation limitée à l’auteur et à la fenêtre de 30 minutes', () => {
  assert.match(migration, /a\.deleted_by = auth\.uid\(\)/);
  assert.match(migration, /a\.deleted_at > now\(\) - interval '30 minutes'/);
  assert.match(migration, /pilotage_can_delete_client_storage/);
});
