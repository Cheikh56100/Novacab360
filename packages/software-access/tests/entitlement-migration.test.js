import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const migration = path.resolve(here, '../../../supabase/migrations/20261216225200_novacab_team_software_entitlement_and_active_cabinet_guard_20261216.sql');
const sql = readFileSync(migration, 'utf8');

test('la dérogation individuelle exige membre et cabinet actifs, licence cabinet et logiciel disponible', () => {
  assert.match(sql, /create trigger novacab_guard_team_software_entitlement_lifecycle/i);
  assert.match(sql, /on public\.novacab_team_software_access/i);
  assert.match(sql, /p\.is_active is true/i);
  assert.match(sql, /ca\.is_enabled is true/i);
  assert.match(sql, /s\.lifecycle_status = 'available'/i);
  assert.match(sql, /left\(s\.launch_path, 2\) <> '\/\/'/i);
});

test('le contrôle central des licences tient compte du statut actif du cabinet', () => {
  const fn = sql.slice(sql.indexOf('create or replace function private.novacab_has_software_access'));
  assert.match(fn, /join public\.portefeuilles p/i);
  assert.match(fn, /p\.is_active is true/i);
  assert.match(fn, /coalesce\(ta\.is_enabled, true\) = true/i);
});
