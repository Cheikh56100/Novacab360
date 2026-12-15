import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSuiviAnnuelRoute, readSuiviAnnuelTab, writeSuiviAnnuelTab, SUIVI_ANNUEL_STORAGE_KEY } from './suiviAnnuelRoutes.js';

test('chaque ancien identifiant ouvre le bon onglet du suivi annuel', () => {
  assert.deepEqual(resolveSuiviAnnuelRoute('tax'), { page: 'suivi-annuel', tab: 'fiscalite' });
  assert.deepEqual(resolveSuiviAnnuelRoute('process-budgets'), { page: 'suivi-annuel', tab: 'budgets' });
  assert.deepEqual(resolveSuiviAnnuelRoute('process-bilan'), { page: 'suivi-annuel', tab: 'bilans' });
  assert.deepEqual(resolveSuiviAnnuelRoute('annual'), { page: 'suivi-annuel', tab: 'bilans' });
});

test('un identifiant inconnu reste une route indépendante', () => {
  assert.deepEqual(resolveSuiviAnnuelRoute('planning'), { page: 'planning', tab: null });
  assert.deepEqual(resolveSuiviAnnuelRoute(''), { page: 'home', tab: null });
});

test('la route canonique restaure l’onglet mémorisé avec Fiscalité en repli', () => {
  assert.deepEqual(resolveSuiviAnnuelRoute('suivi-annuel', 'budgets'), { page: 'suivi-annuel', tab: 'budgets' });
  assert.deepEqual(resolveSuiviAnnuelRoute('suivi-annuel', 'inconnu'), { page: 'suivi-annuel', tab: 'fiscalite' });
});

test('lecture et écriture de l’onglet mémorisé sont protégées', () => {
  const values = new Map([[SUIVI_ANNUEL_STORAGE_KEY, 'bilans']]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(readSuiviAnnuelTab(storage), 'bilans');
  writeSuiviAnnuelTab('budgets', storage);
  assert.equal(readSuiviAnnuelTab(storage), 'budgets');
  assert.equal(readSuiviAnnuelTab({ getItem(){ throw new Error('blocked'); } }), 'fiscalite');
});
