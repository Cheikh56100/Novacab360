import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const main=readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');
const legacy=readFileSync(new URL('../main.jsx',import.meta.url),'utf8');
test('la fiche client permet de renseigner et sauvegarder le logiciel comptable',()=>{assert.match(main,/Logiciel comptable du dossier/);assert.match(main,/onSaveDataPatch\(client\.id,\{logiciel:softwareDraft\.trim\(\)\}\)/);});
test('la matrice TVA dispose d’une recherche par client et identifiants',()=>{assert.match(legacy,/Rechercher un dossier, SIREN, logiciel/);assert.match(legacy,/x\.client\.siren/);assert.match(legacy,/x\.client\.siret/);});
test('le mode sombre et son bouton sont supprimés',()=>{assert.doesNotMatch(main,/className="theme-toggle"/);assert.match(main,/dataset\.theme='light'/);assert.doesNotMatch(main,/Mode sombre/);});
