import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MISSION_FAMILIES } from '../../../packages/billing/src/missionFamilies.js';
import { MISSION_FAMILIES as FACTURATION_FAMILIES } from '../../novacab-facturation/src/billing/dashboardMetrics.js';
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

test('Temps et Facturation partagent la même liste de missions', () => {
  assert.equal(MISSION_FAMILIES.length, 10);
  assert.deepEqual(FACTURATION_FAMILIES, MISSION_FAMILIES);
});

test('la saisie propose les missions de Facturation, puis une tâche saisie à la main', () => {
  assert.match(app, /MISSION_FAMILIES\.map/);
  assert.match(app, /Sélectionner une mission/);
  assert.match(app, /Tâche réalisée/);
  assert.doesNotMatch(app, /Temps général sur le dossier/);
  assert.doesNotMatch(app, /from\('novacab_missions'\)/);
  assert.match(app, /mission_label_snapshot:activityScope==='client'\?missionFamily:null/);
});

test('l’en-tête de Temps ne répète pas le logo déjà fourni par l’en-tête commun', () => {
  const header = app.match(/<header className="topbar">.*?<\/header>/s)[0];
  assert.doesNotMatch(header, /className="brand"|novacab-mark/);
});
