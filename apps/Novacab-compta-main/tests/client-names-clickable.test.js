import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const main = read('src/main.jsx');
const social = read('src/SocialHubPage.jsx');
const legal = read('src/LegalHubPage.jsx');
const missions = read('src/MissionsPage.jsx');
const ago = read('src/ageAgo/AgeAgoPage.jsx');

test('TVA ouvre la fiche client depuis le nom du dossier', () => {
  assert.match(main, /className="vat-client-link" onClick=\{\(\)=>onOpenClient\?\.\(x\.client\)\}/);
  assert.match(main, /onOpenClient=\{openClient\}/);
});

test('Social ouvre la fiche client depuis les listes et suivis', () => {
  assert.match(social, /onOpenClient\?\.\(c\)/);
  assert.match(social, /className="sl-client-link"/);
});

test('Juridique transmet l’action vers les demandes et AGE/AGO', () => {
  assert.match(legal, /onOpenClient=\{onOpenClient\}/);
  assert.match(missions, /className="mi-client-link"/);
  assert.match(ago, /className="ago-client-link"/);
});
