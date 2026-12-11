import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const edge = readFileSync(new URL('../supabase/functions/process-platform-invite-user/index.ts', import.meta.url), 'utf8');

test('un compte invité doit définir son mot de passe avant d’accéder à l’espace', () => {
  assert.match(edge, /invited_by_platform:\s*true/);
  assert.match(app, /user_metadata\?\.invited_by_platform === true/);
  assert.match(app, /if \(!session \|\| requiresPasswordSetup\)/);
  assert.match(app, /authMode=\{requiresPasswordSetup \? 'set-password' : authMode\}/);
});

test('la création du mot de passe vérifie la confirmation et met à jour Supabase Auth', () => {
  assert.match(app, /password !== confirmPassword/);
  assert.match(app, /supabase\.auth\.updateUser\(\{/);
  assert.match(app, /password_setup_completed:\s*true/);
  assert.match(app, /invited_by_platform:\s*false/);
  assert.match(app, /Enregistrer mon mot de passe/);
});
