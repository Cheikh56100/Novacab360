import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDepartureInventory } from '../src/closure/departureSnapshot.js';

test('un départ clôturé affiche la photographie validée et non l’inventaire courant', () => {
  const live = [{ id: '1', status: 'assigned', label: 'Ordinateur' }];
  const snapshot = [{ id: '1', status: 'returned', label: 'Ordinateur', return_date: '2026-11-25' }];
  assert.deepEqual(resolveDepartureInventory(live, { status: 'closed', inventory_snapshot: snapshot }), snapshot);
});

test('un départ en cours continue d’afficher les données de l’inventaire courant', () => {
  const live = [{ id: '1', status: 'assigned' }];
  assert.deepEqual(resolveDepartureInventory(live, { status: 'in_progress', inventory_snapshot: [] }), live);
});

test('une photographie invalide ne remplace pas l’inventaire courant', () => {
  const live = [{ id: '1', status: 'assigned' }];
  assert.deepEqual(resolveDepartureInventory(live, { status: 'closed', inventory_snapshot: null }), live);
});

test('une réponse d’inventaire absente est normalisée en liste vide', () => {
  assert.deepEqual(resolveDepartureInventory(null, null), []);
});
