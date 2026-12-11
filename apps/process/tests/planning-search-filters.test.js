import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/bilans/bilans.css', import.meta.url), 'utf8');

test('planning prévisionnel propose une recherche client et des filtres combinables', () => {
  for (const token of ['planningSearch', 'planningStatus', 'planningCollaborator', 'planningCdm', 'planningBudget', 'planningFilteredRows']) {
    assert.ok(page.includes(token), `missing ${token}`);
  }
  assert.ok(page.includes('Rechercher un client, code dossier'));
  assert.ok(page.includes('Réinitialiser les filtres'));
});

test('planning prévisionnel permet de trier et conserve l’exercice choisi', () => {
  for (const token of ['client-asc', 'client-desc', 'date-asc', 'date-desc', 'planningSort']) {
    assert.ok(page.includes(token), `missing ${token}`);
  }
  assert.ok(page.includes('selectedYear'));
});

test('contrôles du planning sont adaptés aux petits écrans', () => {
  assert.ok(css.includes('bilans-planning-filters'));
  assert.ok(css.includes('@media(max-width:700px)'));
});
