import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Temps ne télécharge plus le JSON complet de tous les clients au démarrage', () => {
  assert.doesNotMatch(app, /select\('id,portefeuille_id,data'\)/);
  assert.match(app, /nom:data->>nom/);
  assert.match(app, /function ensureClients\(\)/);
});

test('la liste des clients est différée mais demandée dès que la saisie ou le chronomètre en a besoin', () => {
  assert.match(app, /setTimeout\(ensureClients,1500\)/);
  assert.match(app, /if\(showEntry\|\|timerStart\)ensureClients\(\)/);
});

test('les polices sont préchargées en parallèle (preconnect + feuille de style dans le HTML)', () => {
  assert.match(html, /rel="preconnect" href="https:\/\/fonts\.googleapis\.com"/);
  assert.match(html, /rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2/);
});
