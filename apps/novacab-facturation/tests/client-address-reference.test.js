import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClientAddress } from '../src/clientAddress.js';

test('la fiche client structurée complète les adresses depuis legal', () => {
  const client = normalizeClientAddress({}, { head_office: '12 rue des Lilas', address_extra: 'Bâtiment B', postal_code: '93200', city: 'Saint-Denis', country: 'France' });
  assert.equal(client.adresse, '12 rue des Lilas');
  assert.equal(client.complementAdresse, 'Bâtiment B');
  assert.equal(client.codePostal, '93200');
  assert.equal(client.ville, 'Saint-Denis');
  assert.equal(client.pays, 'France');
});

test('les coordonnées historiques clients.data restent prioritaires lorsqu’elles sont présentes', () => {
  const client = normalizeClientAddress({ adresse: '1 avenue Centrale', codePostal: '75001', ville: 'Paris' }, { head_office: 'ancienne adresse', postal_code: '00000', city: 'Ancienne ville' });
  assert.equal(client.adresse, '1 avenue Centrale');
  assert.equal(client.codePostal, '75001');
  assert.equal(client.ville, 'Paris');
});
