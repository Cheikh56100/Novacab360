import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');

test('les paramètres TVA du profil client partagé sont réinjectés dans les données utilisées par la grille TVA', () => {
  assert.match(source, /tvaRegime:pickConfigured\(profileData\.legal\?\.vat_regime/);
  assert.match(source, /tvaPeriodicite:pickConfigured\(profileData\.legal\?\.vat_periodicity/);
  assert.match(source, /tvaExig:pickConfigured\(profileData\.legal\?\.vat_due_day/);
});

test('les profils partagés sont également recherchés si le portefeuille du compte historique est absent', () => {
  assert.ok(source.includes('const missingProfileIds=clientRows.map(row=>String(row.id)).filter(id=>!profileByClient.has(id));'));
  assert.ok(source.includes(".in('client_id',missingProfileIds.slice(offset,offset+100))"));
});
