import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('la migration de temps protège le périmètre client et le portefeuille par RLS', () => {
  const sql = fs.readFileSync('supabase/migrations/20270124_process_client_time_tracking.sql', 'utf8');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /pilotage_can_access_client_id\(process_client_time_entries\.portefeuille_id, process_client_time_entries\.client_id\)/);
  assert.match(sql, /t\.auth_user_id = auth\.uid\(\)/);
  assert.match(sql, /process_can_manage_collaborator_costs/);
  assert.match(sql, /status in \('draft','submitted'\)/);
  assert.match(sql, /validated_by is not null and validated_at is not null/);
});

test('le temps productif annuel est facultatif et strictement positif lorsqu’il est renseigné', () => {
  const sql = fs.readFileSync('supabase/migrations/20270124_process_client_time_tracking.sql', 'utf8');
  assert.match(sql, /annual_productive_hours numeric\(8,2\)/);
  assert.match(sql, /annual_productive_hours is null or annual_productive_hours > 0/);
});
