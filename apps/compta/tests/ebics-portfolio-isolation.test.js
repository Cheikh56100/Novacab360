import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const api = fs.readFileSync('src/administration/administrationApi.js', 'utf8');
const page = fs.readFileSync('src/administration/AdministrationHubPage.jsx', 'utf8');

test('EBICS Compta exige un portefeuille et filtre les procédures sur celui-ci', () => {
  assert.match(api, /listEbicsProcedures\(portefeuilleId\)/);
  assert.match(api, /if \(!portefeuilleId\) throw new Error\('Portefeuille introuvable/);
  assert.match(api, /\.eq\('portefeuille_id', portefeuilleId\)\.eq\('category', 'ebics'\)/);
});

test('tous les chargements EBICS du hub Compta transmettent le portefeuille courant', () => {
  assert.equal((page.match(/api\.listEbicsProcedures\(portefeuilleId\)/g) || []).length, 2);
  assert.doesNotMatch(page, /api\.listEbicsProcedures\(\)/);
});
