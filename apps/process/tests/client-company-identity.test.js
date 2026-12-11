import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const creation = fs.readFileSync(new URL('../src/clients/ClientCreationPage.jsx', import.meta.url), 'utf8');
const profile = fs.readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');
const mapping = fs.readFileSync(new URL('../../../packages/clients/src/clientProfile.js', import.meta.url), 'utf8');

test('création client : enrichissement SIREN et informations juridiques/fiscales', () => {
  for (const label of ['Capital social (€)', 'Code NAF / APE', 'Secteur d’activité', 'Régime fiscal', 'Régime d’imposition', 'Catégorie fiscale']) assert.ok(creation.includes(label), label);
  assert.match(creation, /recherche-entreprises\.api\.gouv\.fr/);
  assert.match(creation, /firstFiscalYearType: longSuggested/);
});

test('fiche client : identité juridique, fiscalité et premier exercice sont enregistrables', () => {
  for (const key of ['legal_form', 'capital', 'naf_code', 'tax_regime', 'tax_imposition', 'tax_category', 'first_fiscal_year_type', 'first_fiscal_year_end']) assert.ok(profile.includes(key), key);
  assert.match(profile, /Situation fiscale/);
  assert.match(mapping, /capital: result\.capital_social/);
  assert.match(mapping, /sector: sectorFromNaf/);
});
