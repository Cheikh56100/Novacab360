import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20270117_process_activate_invited_team_member.sql', import.meta.url), 'utf8');

test('activation invitation : le frontend enregistre le mot de passe puis appelle la RPC sécurisée', () => {
  assert.match(main, /supabase\.auth\.updateUser\(\{[\s\S]*?password,[\s\S]*?password_setup_completed: true/);
  assert.match(main, /supabase\.rpc\('process_activate_invited_team_member'\)/);
  assert.match(main, /setRequiresPasswordSetup\(false\)/);
});

test('activation invitation : exception trigger limitée à sa propre fiche et au seul changement de statut', () => {
  assert.match(migration, /OLD\.auth_user_id = auth\.uid\(\)/);
  assert.match(migration, /OLD\.statut = 'en_attente'[\s\S]*?NEW\.statut = 'actif'/);
  assert.match(migration, /u\.encrypted_password/);
  assert.match(migration, /i\.team_member_id = OLD\.id[\s\S]*?i\.status = 'sent'/);
  assert.match(migration, /NEW\.roles is not distinct from OLD\.roles/);
  assert.match(migration, /NEW\.portefeuille_id is not distinct from OLD\.portefeuille_id/);
  assert.match(migration, /revoke all on function public\.process_activate_invited_team_member\(\) from public, anon/);
});

test('la récupération de mot de passe ne déclenche pas l’activation métier des invitations', () => {
  assert.match(main, /const isPlatformInvitation = metadata\.invited_by_platform === true/);
  assert.match(main, /if \(isPlatformInvitation\) \{[\s\S]*?process_activate_invited_team_member/);
});
