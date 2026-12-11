import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const component = readFileSync(new URL('../../../packages/notifications/src/NotificationsPopover.jsx', import.meta.url), 'utf8');

test('la cloche Process ouvre le panneau sans naviguer vers les alertes', () => {
  assert.match(main, /<NotificationsPopover supabase=\{supabase\} userId=\{session\?\.user\?\.id\} visibleClientIds=\{[^}]+\} \/>/);
  assert.doesNotMatch(main, /suite-icon-button[^\n]*onClick=\{\(\)=>go\('alerts'\)\}[^\n]*title="Notifications"/);
});

test('le centre Process lit les notifications du compte connecté', () => {
  assert.match(component, /\.from\('notifications'\)/);
  assert.match(component, /\.eq\('user_id', userId\)/);
});

test('le centre Process permet le marquage individuel et global comme lu', () => {
  assert.match(component, /update\(\{ lu: true, read_at: now \}\)/);
  assert.match(component, /Tout marquer comme lu/);
});
