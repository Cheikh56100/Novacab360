import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration = fs.readFileSync(new URL('../supabase/migrations/20270111_process_admin_notification_role_normalization.sql', import.meta.url), 'utf8');
const permissions = fs.readFileSync(new URL('../supabase/migrations/20270109_process_admin_role_normalization.sql', import.meta.url), 'utf8');

test('les notifications utilisent la même normalisation de rôle que les permissions du cockpit', () => {
  const normalizedRole = /lower\(regexp_replace\(trim\(coalesce\(t\.role::text, ''\)\), '\[\[:space:\]-\]\+', '_', 'g'\)\)/;
  assert.match(migration, normalizedRole);
  assert.match(permissions, normalizedRole);
  assert.match(migration, /lower\(regexp_replace\(trim\(r\.role_name\), '\[\[:space:\]-\]\+', '_', 'g'\)\)/);
});

test('les notifications ciblent uniquement les membres actifs du même portefeuille', () => {
  assert.match(migration, /t\.portefeuille_id::text = new\.portefeuille_id/);
  assert.match(migration, /lower\(trim\(coalesce\(t\.statut, 'actif'\)\)\) = 'actif'/);
  assert.match(migration, /t\.auth_user_id <> new\.created_by/);
});

test('les protections SECURITY DEFINER et search_path restent explicites', () => {
  assert.match(migration, /security definer[\s\S]*set search_path = public, pg_temp/i);
  assert.match(migration, /revoke all on function public\.process_notify_admin_request\(\) from public, anon, authenticated/i);
});
