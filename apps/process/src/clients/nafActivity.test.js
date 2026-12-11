import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNafCode, resolveNafActivity, resolveNafCode, lookupNafActivityLabel } from './nafActivity.js';

test('normalise les codes APE avec ou sans séparateur', () => {
  assert.equal(normalizeNafCode('6201Z'), '62.01Z');
  assert.equal(normalizeNafCode('62.01z'), '62.01Z');
  assert.equal(normalizeNafCode(' 62.01Z '), '62.01Z');
  assert.equal(normalizeNafCode('00.00Z'), '00.00Z');
  assert.equal(normalizeNafCode('invalide'), '');
});

test('extrait le libellé et le code des structures de réponse Sirene', () => {
  assert.equal(resolveNafActivity({ activite_principale: { code: '62.01Z', libelle: 'Programmation informatique' } }), 'Programmation informatique');
  assert.equal(resolveNafCode({ activite_principale: { code: '6201Z' } }), '62.01Z');
  assert.equal(resolveNafCode({ activite_principale: '62.01Z' }), '62.01Z');
});

test('ne fabrique pas de libellé pour un code absent ou invalide', async () => {
  assert.equal(await lookupNafActivityLabel(''), '');
  assert.equal(await lookupNafActivityLabel('not-a-code'), '');
});

test('interroge le référentiel RDF Insee et met le libellé en cache', async () => {
  const previousFetch = globalThis.fetch;
  let requested = '';
  globalThis.fetch = async url => {
    requested = String(url);
    return { ok: true, json: async () => ({ results: { bindings: [{ label: { value: 'Programmation informatique' } }] } }) };
  };
  try {
    assert.equal(await lookupNafActivityLabel('62.01Z'), 'Programmation informatique');
    assert.match(requested, /rdf\.insee\.fr\/sparql/);
    assert.match(decodeURIComponent(requested), /62\.01Z/);
  } finally {
    globalThis.fetch = previousFetch;
  }
});
