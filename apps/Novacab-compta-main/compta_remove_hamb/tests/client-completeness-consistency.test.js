import test from 'node:test';
import assert from 'node:assert/strict';
import { completeness } from '../src/clients/clientProfile.js';

test('le registre et la fiche utilisent un calcul canonique avec les données historiques', () => {
  const client = { nom: 'AC INVEST', siren: '925320210', raw_data: { formeJuridique: 'SAS', taxRegime: 'À renseigner', tvaRegime: 'Auto-détection' } };
  const profile = { legal: { legal_form: 'SAS', tax_imposition: 'À renseigner' }, activity: {}, contacts: [{}], leaders: [{}] };
  assert.equal(completeness(profile, client), 13);
});

test('les lignes de contact et dirigeants vides ne gonflent pas le pourcentage', () => {
  assert.equal(completeness({ contacts: [{}], leaders: [{}] }, {}), 0);
});
