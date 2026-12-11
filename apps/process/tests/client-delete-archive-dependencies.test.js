import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20270103_pilotage_client_delete_archive_process_dependencies.sql', import.meta.url), 'utf8');

test('suppression dossier : archive les journaux et suivis avant nettoyage', () => {
  assert.match(migration, /ADD COLUMN IF NOT EXISTS dependency_records jsonb/);
  assert.match(migration, /public\.activity_log/);
  assert.match(migration, /public\.pilotage_depots_bilans/);
  assert.match(migration, /public\.pilotage_depots_bilans_exercices/);
  assert.match(migration, /public\.pilotage_fe_followup/);
  assert.ok(migration.indexOf('dependency_records)') < migration.indexOf("delete from public.activity_log"));
  assert.ok(migration.indexOf('dependency_records)') < migration.indexOf("delete from public.pilotage_fe_followup"));
  assert.ok(migration.indexOf('dependency_records)') < migration.indexOf("delete from public.pilotage_depots_bilans"));
});

test('suppression dossier : les dépendances non prévues restent bloquantes', () => {
  assert.match(migration, /v_dependency\.table_name not in/);
  assert.match(migration, /if jsonb_array_length\(v_blockers\) > 0 then/);
  assert.match(migration, /SECURITY DEFINER/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.pilotage_delete_client_permanently\(text, text\) TO authenticated/);
});
