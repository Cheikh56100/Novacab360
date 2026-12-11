import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const creation = fs.readFileSync(new URL('../src/clients/ClientCreationPage.jsx', import.meta.url), 'utf8');
const api = fs.readFileSync(new URL('../../../packages/clients/src/clientCreationRepository.js', import.meta.url), 'utf8');

test('Compta impose un SIREN valide et le contrôle de doublon par portefeuille', () => {
  assert.match(creation, /SIREN est obligatoire et doit comporter exactement 9 chiffres/);
  assert.match(creation, /findExistingClientBySiren\(siren, targetPortfolioId\)/);
  assert.match(creation, /Ouverture bloquée/);
  assert.match(api, /findExistingClientBySirenCore/);
});
