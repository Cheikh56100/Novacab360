import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');

test('la grille conserve tous les dossiers actifs même sans régime TVA reconnu', () => {
  assert.match(source, /const clientRows=clients\.filter\(c=>!c\.isArchived\)/);
  assert.match(source, /\}\); \/\/ Conserver tous les dossiers actifs/);
  assert.doesNotMatch(source, /\.filter\(x=>\['CA3','CA12','FRANCHISE-NON SOUMIS'\]\.includes\(x\.regime\)\)/);
});

test('un dossier sans régime reste visible avec ses douze colonnes de mois', () => {
  assert.match(source, /if\(!x\.regime\|\|x\.regime==='FRANCHISE-NON SOUMIS'\|\|x\.regime==='NON-SOUMIS'\)return null/);
  assert.match(source, /VAT_MONTHS\.map\(\(m,i\)=>\{const row=getMonthRow\(x,i\)/);
  assert.match(source, /value=\{draft\.regime\}/);
  assert.match(source, /<option value="">À paramétrer<\/option>/);
});

test('un filtre dédié permet de retrouver les dossiers dont le régime reste à renseigner', () => {
  assert.match(source, /regimeFilter==='UNCONFIGURED'&&!x\.regime/);
  assert.match(source, /Régime à renseigner/);
});
