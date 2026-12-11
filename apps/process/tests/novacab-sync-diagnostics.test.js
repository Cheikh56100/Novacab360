import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterNovacabClientsForMember } from '../src/novacabMapping.js';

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

test('Process applique dès le chargement le filtre commun de portefeuille et de rôle', () => {
  assert.match(bridge, /filterNovacabClientsForMember/);
  assert.match(bridge, /const visibleClients = filterNovacabClientsForMember\(nonTrashedClients, member\)/);
  assert.match(bridge, /clientsRemovedByRoleFilter: Math\.max\(0, nonTrashedClients\.length - visibleClients\.length\)/);
});

test('le filtre Process du bridge respecte le portefeuille, le rôle et le statut du membre', () => {
  const rows = [
    { id: 'mine', portefeuille_id: 'p1', collaborateur_id: 'u1' },
    { id: 'other', portefeuille_id: 'p1', collaborateur_id: 'u2' },
    { id: 'foreign', portefeuille_id: 'p2', collaborateur_id: 'u1' },
  ];
  const member = { id: 'u1', role: 'collaborateur', statut: 'actif', portefeuille_id: 'p1' };
  assert.deepEqual(filterNovacabClientsForMember(rows, member).map(row => row.id), ['mine']);
  assert.deepEqual(filterNovacabClientsForMember(rows, { ...member, role: 'admin' }).map(row => row.id), ['mine', 'other']);
  assert.deepEqual(filterNovacabClientsForMember(rows, { ...member, statut: 'inactif' }), []);
});
