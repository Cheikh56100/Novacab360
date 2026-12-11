import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, parseDate, parseAmount } from '../src/billing/collectionsImport.js';

test('parse un relevé CSV séparé par point-virgule et champs entre guillemets', () => {
  const rows = parseCSV('Date opération;Montant;Libellé;Référence;Tiers\n06/11/2026;1 250,50;"Virement; client";ABC-1;Client A');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].description, 'Virement; client');
  assert.equal(parseAmount(rows[0].amount), 1250.5);
});

test('reconnaît les colonnes crédit et débit et conserve les débits négatifs', () => {
  const rows = parseCSV('Date;Crédit;Débit;Libellé\n2026-11-06;500,00;;Virement reçu\n2026-11-07;;32,10;Frais');
  assert.deepEqual(rows.map(r => parseAmount(r.amount)), [500, -32.1]);
});

test('normalise les dates françaises et les montants avec séparateur de milliers', () => {
  assert.equal(parseDate('7/11/26'), '2026-11-07');
  assert.equal(parseAmount('1.234,56 €'), 1234.56);
});

test('rejette les dates impossibles au lieu de les transmettre à PostgreSQL', async () => {
  assert.equal(parseDate('2026-02-30'), '');
  assert.equal(parseDate('31/04/2026'), '');
  assert.equal(parseDate('29/02/2024'), '2024-02-29');
});

test('accepte les espaces insécables et les montants négatifs entre parenthèses', async () => {
  assert.equal(parseAmount('1 234,56 €'), 1234.56);
  assert.equal(parseAmount('(1 234,56)'), -1234.56);
});
