import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSiren,
  findExistingClientBySiren,
  normalizeLegalForm,
  mapSearchResult,
  mergeEnrichment,
} from '../src/index.js';

test('normalise un SIREN sans modifier les neuf chiffres', () => {
  assert.equal(normalizeSiren(' 732 829 320 '), '732829320');
  assert.equal(normalizeSiren('ABC'), '');
});

test('refuse une recherche de doublon sans SIREN valide ou portefeuille', async () => {
  const supabase = { rpc: async () => ({ data: null, error: null }) };
  await assert.rejects(() => findExistingClientBySiren(supabase, '1234', 'portfolio-1'), /9 chiffres/);
  await assert.rejects(() => findExistingClientBySiren(supabase, '732829320', ''), /Portefeuille/);
});

test('recherche un doublon avec les paramètres RPC normalisés', async () => {
  let received;
  const supabase = {
    rpc: async (name, args) => {
      received = { name, args };
      return { data: [{ client_id: 'client-42', client_name: 'ACME', siren: '732829320' }], error: null };
    },
  };
  const result = await findExistingClientBySiren(supabase, '732 829 320', 'portfolio-1');
  assert.deepEqual(received, {
    name: 'pilotage_find_client_by_siren',
    args: { p_siren: '732829320', p_portefeuille_id: 'portfolio-1' },
  });
  assert.deepEqual(result, { id: 'client-42', name: 'ACME', siren: '732829320' });
});

test('mappe le code NAF du siège et conserve le libellé officiel', () => {
  const mapped = mapSearchResult({
    siren: '732829320',
    nom_complet: 'ACME',
    siege: { siret: '73282932000017', activite_principale: '62.01Z', libelle_activite_principale: 'Programmation informatique', code_postal: '75001', libelle_commune: 'Paris' },
  });
  assert.equal(mapped.siren, '732829320');
  assert.equal(mapped.siret, '73282932000017');
  assert.equal(mapped.naf_code, '62.01Z');
  assert.equal(mapped.naf_label, 'Programmation informatique');
  assert.equal(mapped.main_activity, 'Programmation informatique');
});

test('normalise les formes juridiques connues et protège les libellés inconnus codifiés', () => {
  assert.equal(normalizeLegalForm('5710'), 'Société par actions simplifiée (SAS)');
  assert.equal(normalizeLegalForm('9999'), '');
  assert.equal(normalizeLegalForm('SAS'), 'SAS');
});

test('mergeEnrichment ne remplace pas une donnée existante et signale le conflit', () => {
  const result = mergeEnrichment({ legal_name: 'ACME' }, { legal_name: 'ACME FRANCE', siren: '732829320' });
  assert.equal(result.merged.legal_name, 'ACME');
  assert.deepEqual(result.applied, ['siren']);
  assert.equal(result.conflicts[0].key, 'legal_name');
});
