import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bridge = readFileSync(new URL('../src/novacabBridge.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('le diagnostic distingue les lignes renvoyées par Supabase du filtre de rôle Process', () => {
  for (const field of ['supabaseRowsReturned', 'clientsAfterRoleFilter', 'clientsRemovedByRoleFilter', 'teamRowResolved', 'teamRole', 'teamStatus', 'portfolioResolved']) {
    assert.match(bridge, new RegExp(`${field}:`));
  }
  assert.match(main, /Diagnostic de synchronisation Novacab/);
  assert.match(main, /Après RLS/);
});

test('le diagnostic EBICS ne restitue que des compteurs et conserve le bridge en lecture seule', () => {
  for (const field of ['clientsWithEbicsArray', 'clientsWithoutEbicsArray', 'clientsWithBanks', 'totalBanks', 'clientsWithActiveEbicsStatus', 'activeEbicsWithoutBanks', 'activeEbicsWithoutBankArray']) {
    assert.match(bridge, new RegExp(`${field}:`));
  }
  assert.doesNotMatch(bridge, /service_role|SERVICE_ROLE/);
  assert.match(bridge, /politiques RLS/);
});
