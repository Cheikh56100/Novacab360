import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const panel = fs.readFileSync(new URL('../src/lcbft/ClientKnowledgePanel.jsx', import.meta.url), 'utf8');

test('le suivi BE applique les contrôles avant sauvegarde et historisation', () => {
  assert.match(panel, /validateBeneficialOwners\(owners\)/);
  assert.match(panel, /if\(invalidOwners\.length\)\{setError/);
  assert.match(panel, /disabled=\{saving\|\|ownerErrors\.length>0/);
});

test('le suivi BE compare la saisie au dernier instantané sans présenter le total comme une preuve de cohérence', () => {
  assert.match(panel, /compareBeneficialOwners\(latestSnapshot\?\.snapshot_data\?\.beneficial_owners/);
  assert.match(panel, /Nouveau bénéficiaire/);
  assert.match(panel, /Bénéficiaire retiré/);
  assert.match(panel, /ne constitue pas un test de cohérence/);
});

test('une PPE positive fait apparaître une zone d’analyse documentée', () => {
  assert.match(panel, /o\.pep_status==='yes'/);
  assert.match(panel, /Éléments d’analyse PPE/);
});
