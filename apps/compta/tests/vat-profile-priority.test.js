import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');

test('les paramètres TVA du profil partagé sont prioritaires sur les anciennes clés clients.data', () => {
  const start = source.indexOf('const pickConfigured=');
  const end = source.indexOf('sharepointUrl,nom:', start);
  const block = source.slice(start, end);
  assert.ok(block.indexOf('profileData.legal?.vat_regime') < block.indexOf('raw.tvaRegime'));
  assert.ok(block.indexOf('profileData.legal?.vat_periodicity') < block.indexOf('raw.tvaPeriodicite'));
  assert.ok(block.indexOf('profileData.legal?.vat_due_day') < block.indexOf('raw.tvaExig'));
});

test('les anciennes valeurs À renseigner ne masquent plus les valeurs réellement configurées', () => {
  assert.ok(source.includes("['a renseigner','non renseigne','non renseignee','aucun',''].includes(normalized)"));
  assert.match(source, /raw\.includes\('A RENSEIGNER'\)/);
});

test('les valeurs récupérées alimentent toujours les trois clés utilisées par la grille TVA', () => {
  assert.match(source, /tvaRegime:pickConfigured\(/);
  assert.match(source, /tvaPeriodicite:pickConfigured\(/);
  assert.match(source, /tvaExig:pickConfigured\(/);
});
