import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
test('Compta répercute immédiatement les modifications de logiciel comptable dans le portefeuille', () => {
  assert.match(app, /logiciel:String\(data\.logiciel\|\|''\)\.trim\(\)/);
  assert.match(app, /setSelectedClient\(current=>current&&String\(current\.id\)===String\(payload\.new\.id\)/);
  assert.match(app, /<th>LOGICIEL COMPTABLE<\/th>/);
  assert.match(profile, /logiciel:accountingSoftware\.trim\(\)/);
});
test('la liste Compta conserve le tri alphabétique A à Z après recherche', () => {
  assert.match(app, /localeCompare\(String\(b\.nom\|\|b\.raison_sociale\|\|''\),'fr',\{sensitivity:'base',numeric:true\}\)/);
});
