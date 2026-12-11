import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../src/maintien/MaintienMissionPage.jsx', import.meta.url), 'utf8');

test('le maintien de mission charge les deux exercices du même client et portefeuille', () => {
  assert.match(page, /pilotage_maintien_missions/);
  assert.match(page, /Number\(year\)-1/);
  assert.match(page, /eq\('portefeuille_id', client\.portefeuille_id\)/);
  assert.match(page, /eq\('client_id', String\(client\.id\)\)/);
});

test('la comparaison N/N-1 est visible avant validation et ne décide pas automatiquement', () => {
  assert.match(page, /Comparaison automatique avec N-1/);
  assert.match(page, /compareMissionReviews/);
  assert.match(page, /Décision réservée à l’expert-comptable/);
  assert.match(page, /setDecision\('maintain'\)/);
  assert.match(page, /setDecision\('stop'\)/);
});

test('un changement de client ou exercice recharge les données sauvegardées du dossier', () => {
  assert.match(page, /setAnswers\(saved\?\.answers \|\| \{\}\)/);
  assert.match(page, /setPreviousReview\(previousResult\.data \|\| null\)/);
  assert.match(page, /return \(\) => \{ active = false; \}/);
});
