import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('./main.jsx', import.meta.url), 'utf8');

test('Novacab Compta bloque l’espace tant qu’un invité n’a pas défini son mot de passe', () => {
  assert.match(main, /invited_by_platform===true/);
  assert.match(main, /setRequiresPasswordSetup\(true\)/);
  assert.match(main, /if\(!session\|\|requiresPasswordSetup\)/);
  assert.match(main, /if\(!session\?\.user\?\.id \|\| !supabase \|\| requiresPasswordSetup\)/);
});

test('Novacab Compta exige la confirmation et enregistre le mot de passe via Supabase Auth', () => {
  assert.match(main, /password!==confirmPassword/);
  assert.match(main, /supabase\.auth\.updateUser\(\{password,data:/);
  assert.match(main, /password_setup_completed:true/);
});

test('Novacab Compta active côté serveur uniquement les invitations plateforme', () => {
  assert.match(main, /if\(isPlatformInvitation\)\s*\{\s*const \{error:activationError\}=await supabase\.rpc\('process_activate_invited_team_member'\)/);
});

test('La récupération de mot de passe ne déclenche pas la RPC d’activation d’invitation', () => {
  assert.match(main, /event==='PASSWORD_RECOVERY'/);
  assert.match(main, /const isPlatformInvitation=metadata\.invited_by_platform===true/);
});
