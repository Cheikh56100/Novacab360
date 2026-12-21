import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');

test('fiche client : logiciel comptable éditable et enregistré dans clients.data', () => {
  assert.match(source, /className="accounting-software-editor"/);
  assert.match(source, /Logiciel comptable utilisé/);
  assert.match(source, /value=\{accountingSoftware\}/);
  assert.match(source, /logiciel:accountingSoftware\.trim\(\)/);
});

test('fiche client : synthèse affiche les paramètres comptables essentiels', () => {
  for (const label of ['Logiciel comptable', 'Régime fiscal', 'Régime TVA', 'Clôture de l’exercice']) assert.ok(source.includes(label));
  assert.match(source, /client-quick-facts/);
});
