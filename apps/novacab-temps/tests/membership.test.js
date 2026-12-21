import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveUniqueActiveMembership } from '../src/membership.js';

test('résout le portefeuille unique actif', () => {
  const member = { id: 'm1', statut: 'actif', portefeuille_id: 'cabinet-a' };
  assert.equal(resolveUniqueActiveMembership([member]), member);
});

test('ignore les adhésions inactives', () => {
  const member = { id: 'm2', statut: 'actif', portefeuille_id: 'cabinet-a' };
  assert.equal(resolveUniqueActiveMembership([
    { id: 'old', statut: 'inactif', portefeuille_id: 'cabinet-b' }, member
  ]), member);
});

test('refuse de choisir arbitrairement entre plusieurs portefeuilles actifs', () => {
  assert.throws(() => resolveUniqueActiveMembership([
    { id: 'm1', statut: 'actif', portefeuille_id: 'cabinet-a' },
    { id: 'm2', statut: 'active', portefeuille_id: 'cabinet-b' }
  ]), /plusieurs portefeuilles/i);
});

test('refuse un profil sans portefeuille', () => {
  assert.throws(() => resolveUniqueActiveMembership([
    { id: 'm1', statut: 'actif', portefeuille_id: null }
  ]), /aucun portefeuille/i);
});
