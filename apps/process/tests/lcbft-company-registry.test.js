import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidSiren, normalizeCompanyResult, normalizeSiren } from '../src/lcbft/companyRegistry.js';

test('normalise et valide un SIREN', () => {
  assert.equal(normalizeSiren('552 100 554'), '552100554');
  assert.equal(isValidSiren('552100554'), true);
  assert.equal(isValidSiren('123456789'), false);
});

test('normalise les données publiques du siège, de l’activité et des dirigeants', () => {
  const company = normalizeCompanyResult({
    siren: '552100554', nom_complet: 'Entreprise Exemple', nature_juridique: 'SAS',
    etat_administratif: 'A', activite_principale: '69.20Z', libelle_activite_principale: 'Activités comptables',
    siege: { numero_voie: '10', type_voie: 'RUE', libelle_voie: 'DE LA PAIX', code_postal: '75002', libelle_commune: 'PARIS' },
    dirigeants: [{ prenoms: 'Jean', nom: 'Dupont', qualite: 'Président' }], date_creation: '2019-04-02',
  });
  assert.equal(company.headquarters, '10 RUE DE LA PAIX 75002 PARIS');
  assert.equal(company.nafCode, '69.20Z');
  assert.equal(company.leaders[0].name, 'Jean Dupont');
  assert.equal(company.creationDate, '2019-04-02');
  assert.ok(company.retrievedAt);
});
