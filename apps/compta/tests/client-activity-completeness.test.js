import test from 'node:test';
import assert from 'node:assert/strict';
import { completeness, mapSearchResult } from '../src/clients/clientProfile.js';
import { resolveNafActivity, resolveNafCode } from '../clients/nafActivity.js';

test('récupère le libellé d’activité depuis les variantes de réponse de l’API publique', () => {
  const result = { siren: '356000000', activite_principale: '53.10Z', siege: { activite_principale_naf_rev2: { code: '53.10Z', libelle: 'Activités de poste dans le cadre d’une obligation de service universel' } } };
  assert.equal(resolveNafActivity(result), 'Activités de poste dans le cadre d’une obligation de service universel');
  assert.equal(resolveNafCode(result), '53.10Z');
  const mapped = mapSearchResult(result);
  assert.equal(mapped.main_activity, 'Activités de poste dans le cadre d’une obligation de service universel');
  assert.equal(mapped.naf_code, '53.10Z');
});

test('ne présente jamais un code APE seul comme libellé d’activité', () => {
  assert.equal(resolveNafActivity({ activite_principale: '53.10Z', siege: { activite_principale: '53.10Z' } }), '');
});

test('la complétude se recalcule à chaque ajout ou retrait d’une information', () => {
  const base = { legal: { legal_name: 'AC INVEST' }, activity: {}, contacts: [], leaders: [] };
  const before = completeness(base, {});
  const withActivity = { ...base, activity: { main_activity: 'Conseil pour les affaires' } };
  const afterAdd = completeness(withActivity, {});
  const afterEdit = completeness({ ...withActivity, activity: { main_activity: '' } }, {});
  assert.ok(afterAdd > before);
  assert.equal(afterEdit, before);
});

test('code APE séparé et libellé à vérifier sans écraser une activité manuelle', () => {
  const mapped = mapSearchResult({ activite_principale: '62.02A' });
  assert.equal(mapped.naf_code, '62.02A');
  assert.equal(mapped.main_activity, '');
  assert.equal(completeness({ activity: { main_activity: '', naf_code: '62.02A' } }, {}), 3);
  const official = mapSearchResult({ activite_principale: '62.02A', libelle_activite_principale: 'Conseil en systèmes et logiciels informatiques' });
  assert.equal(official.main_activity, 'Conseil en systèmes et logiciels informatiques');
});
