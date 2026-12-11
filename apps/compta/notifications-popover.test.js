import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('./src/main.jsx', import.meta.url), 'utf8');
const component = readFileSync(new URL('../../packages/notifications/src/NotificationsPopover.jsx', import.meta.url), 'utf8');

test('la cloche Compta ouvre le panneau sans changer de route', () => {
  assert.match(main, /<NotificationsPopover supabase=\{supabase\} userId=\{session\?\.user\?\.id\} visibleClientIds=\{[^}]+\} \/>/);
  assert.doesNotMatch(main, /suite-icon-button[^\n]*onClick=\{\(\)=>setActive\('follow'\)\}[^\n]*title="Notifications"/);
});

test('le centre lit uniquement les notifications du compte connecté', () => {
  assert.match(component, /\.from\('notifications'\)/);
  assert.match(component, /\.eq\('user_id', userId\)/);
  assert.match(component, /\.order\('created_at', \{ ascending: false \}\)/);
});

test('le centre affiche le compteur et permet le marquage comme lu', () => {
  assert.match(component, /notification-count/);
  assert.match(component, /update\(\{ lu: true, read_at: now \}\)/);
  assert.match(component, /Tout marquer comme lu/);
});
