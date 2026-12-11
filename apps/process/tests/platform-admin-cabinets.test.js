import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20270115_process_platform_admin_cabinets.sql', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/platform/PlatformPage.jsx', import.meta.url), 'utf8');
const api = readFileSync(new URL('../src/platform/platformApi.js', import.meta.url), 'utf8');

test('administration des cabinets : création et modification depuis l’espace Plateforme', () => {
  assert.match(page, /Nouveau cabinet/);
  assert.match(page, /Modifier le cabinet/);
  assert.match(page, /platformCalls\.createCabinet/);
  assert.match(page, /platformCalls\.updateCabinet/);
  assert.match(api, /process_platform_create_cabinet/);
  assert.match(api, /process_platform_update_cabinet/);
});

test('RPC cabinet : contrôle propriétaire, validation et audit', () => {
  assert.equal((migration.match(/perform public\.process_platform_assert_owner\(\);/g) || []).length, 3);
  assert.match(migration, /platform\.admin\.cabinet\.create/);
  assert.match(migration, /platform\.admin\.cabinet\.update/);
  assert.match(migration, /Ce domaine est déjà associé/);
  assert.match(migration, /grant execute on function public\.process_platform_create_cabinet\(text,text\) to authenticated/i);
});

test('la suspension cabinet n’est pas présentée comme active sans contrôle global des accès', () => {
  assert.match(page, /La suspension reste désactivée/);
  assert.match(migration, /La suspension des cabinets n'est volontairement pas incluse/);
});
