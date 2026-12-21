import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const creation = fs.readFileSync(new URL('../src/clients/ClientCreationPage.jsx', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('création client : enrichissement SIREN et identité juridique/fiscale', () => {
  for (const label of ['Capital social (€)', 'Code NAF / APE', 'Secteur d’activité', 'Régime fiscal', 'Régime d’imposition', 'Catégorie fiscale']) assert.ok(creation.includes(label), label);
  assert.match(creation, /recherche-entreprises\.api\.gouv\.fr/);
  assert.match(creation, /firstFiscalYearType: longSuggested/);
});

test('fiche client : onglet identité juridique et fiscale avec sauvegarde des données', () => {
  assert.match(app, /id:'identity',label:'Identité juridique & fiscale'/);
  for (const key of ['taxRegime','taxImposition','taxCategory','capital','nafCode','companyCreationDate','firstFiscalYearType','firstFiscalYearEnd']) assert.ok(app.includes(key), key);
  assert.match(app, /data\.taxCategory=draft\.taxCategory/);
});
