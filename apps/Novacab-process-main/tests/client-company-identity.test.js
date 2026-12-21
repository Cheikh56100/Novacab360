import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeSiren } from '../../../packages/clients/src/clientIdentity.js';
import { mapSearchResult } from '../../../packages/clients/src/clientProfile.js';

const profile = fs.readFileSync(new URL('../src/clients/ClientProfilePage.jsx', import.meta.url), 'utf8');

test('référentiel partagé : enrichissement SIREN, capital, activité et forme juridique', () => {
  assert.equal(normalizeSiren('123 456 789'), '123456789');
  const mapped = mapSearchResult({
    nom_complet: 'ALPHA CONSEIL', siren: '123456789', capital_social: 12000,
    libelle_nature_juridique: 'Société par actions simplifiée', activite_principale: '70.22Z',
    libelle_section_activite_principale: 'Activités spécialisées, scientifiques et techniques',
    siege: { siret: '12345678900011', code_postal: '75001', libelle_commune: 'Paris' },
  });
  assert.equal(mapped.legal_name, 'ALPHA CONSEIL');
  assert.equal(mapped.capital, 12000);
  assert.equal(mapped.siren, '123456789');
  assert.equal(mapped.naf_code, '70.22Z');
  assert.equal(mapped.legal_form, 'Société par actions simplifiée');
});

test('fiche client : identité juridique, fiscalité et premier exercice sont enregistrables', () => {
  for (const key of ['legal_form', 'capital', 'naf_code', 'tax_regime', 'tax_imposition', 'tax_category', 'first_fiscal_year_type', 'first_fiscal_year_end']) assert.ok(profile.includes(key), key);
  assert.match(profile, /Situation fiscale/);
  assert.match(profile, /Taux de TVA facturé/);
});
