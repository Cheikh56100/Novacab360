import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20270116_process_platform_user_invitations.sql', import.meta.url), 'utf8');
const edge = readFileSync(new URL('../supabase/functions/process-platform-invite-user/index.ts', import.meta.url), 'utf8');
const api = readFileSync(new URL('../src/platform/platformApi.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/platform/PlatformPage.jsx', import.meta.url), 'utf8');

 test('invitations : suivi dédié, RLS active et accès réservé au service role', () => {
  assert.match(migration, /create table if not exists public\.process_platform_user_invitations/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.process_platform_user_invitations from public, anon, authenticated/i);
  assert.match(migration, /grant all on table public\.process_platform_user_invitations to service_role/i);
});

test('invitation : vérification du propriétaire et opérations privilégiées côté serveur', () => {
  assert.match(edge, /caller\.rpc\('process_platform_open'\)/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /admin\.auth\.admin\.inviteUserByEmail/);
  assert.match(edge, /caller\.rpc\('process_platform_create_team_member'/);
  assert.match(edge, /admin\.auth\.admin\.deleteUser/);
  assert.doesNotMatch(api, /SERVICE_ROLE_KEY|service_role/i);
});

test('rôles cumulables : rôle principal et rôles complémentaires sont restitués ensemble', () => {
  assert.match(migration, /array_remove\(array\[coalesce\(t\.role,''\)\] \|\| coalesce\(t\.roles, array\[\]::text\[\]\), ''\)/);
  assert.match(edge, /p_role: roles\[0\]/);
  assert.match(edge, /p_roles: roles/);
  assert.match(page, /Rôles cumulables/);
  assert.match(page, /inviteUser/);
});

test('super_admin ne peut pas être attribué via le formulaire de cabinet', () => {
  assert.match(edge, /const allowedRoles = new Set\(/);
  assert.doesNotMatch(edge, /'super_admin',/);
  assert.match(page, /Le rôle super_admin est exclu/);
});
