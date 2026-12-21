import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration = fs.readFileSync('supabase/migrations/20270127_process_client_time_validation_integrity.sql', 'utf8');
const panel = fs.readFileSync('src/strategic/ClientTimeTrackingPanel.jsx', 'utf8');

test('la validation du temps est horodatée et attribuée côté serveur', () => {
  assert.match(migration, /new\.validated_by := auth\.uid\(\)/i);
  assert.match(migration, /new\.validated_at := now\(\)/i);
  assert.match(migration, /old\.status <> 'submitted' or not v_can_manage/i);
  assert.doesNotMatch(panel, /validated_by\s*:\s*userId/);
  assert.doesNotMatch(panel, /validated_at\s*:\s*new Date\(\)/);
});

test('une saisie validée est verrouillée et son rattachement métier est immuable', () => {
  assert.match(migration, /old\.status = 'validated'[\s\S]{0,180}Une saisie validée est verrouillée/i);
  assert.match(migration, /new\.portefeuille_id is distinct from old\.portefeuille_id/i);
  assert.match(migration, /new\.client_id is distinct from old\.client_id/i);
  assert.match(migration, /new\.team_member_id is distinct from old\.team_member_id/i);
  assert.match(migration, /new\.created_by is distinct from old\.created_by/i);
});

test('le rejet exige un motif et la direction habilitée', () => {
  assert.match(migration, /new\.status = 'rejected' and old\.status = 'submitted'/i);
  assert.match(migration, /length\(btrim\(coalesce\(new\.rejection_reason,''\)\)\) = 0/i);
  assert.match(panel, /NOVACAB Temps/);
  assert.doesNotMatch(panel, /process_client_time_entries/);
  assert.match(panel, /href="\/temps\/"/);
});
