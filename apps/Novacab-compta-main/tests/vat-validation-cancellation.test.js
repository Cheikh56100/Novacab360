import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const calendar = fs.readFileSync(new URL('../src/tax/vatCalendar.js', import.meta.url), 'utf8');

test('la cellule TVA validée propose une annulation avec confirmation', () => {
  assert.match(main, /status==='OK'\)\{setReviewCell\(\{clientId:x\.client\.id,month:m,status:'OK'\}\);return;\}/);
  assert.match(main, /Annuler la validation/);
  assert.match(main, /window\.confirm\(`Annuler la validation de la TVA/);
});

test('l’annulation remet la déclaration à préparer sans suppression physique', () => {
  assert.match(main, /nextStatus==='ANNULER'\?vatCancellationPatch\(updatedAt\)/);
  assert.match(main, /\.update\(patch\)\.eq\('id',row\.id\)/);
  assert.match(calendar, /workflow_status: null,[\s\S]*statut: 'a_preparer',[\s\S]*date_transmission: null/);
  assert.doesNotMatch(main, /nextStatus==='ANNULER'[\s\S]{0,300}\.delete\(/);
});
