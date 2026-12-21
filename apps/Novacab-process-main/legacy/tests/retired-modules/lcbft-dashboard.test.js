import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/lcbft/lcbft.css', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('tableau de bord LCB-FT : agrège les diligences, opérations, questionnaires et revues client', () => {
  for (const table of ['lcbft_diligences','lcbft_sensitive_operations','lcbft_questionnaires','lcbft_client_knowledge']) {
    assert.match(page, new RegExp(`from\\('${table}'\\)`));
  }
  assert.match(page, /openDiligences/);
  assert.match(page, /overdueOperations/);
  assert.match(page, /pendingQuestionnaires/);
  assert.match(page, /reviewsDue/);
});

test('tableau de bord : accès direct au dossier et à la rubrique concernée', () => {
  assert.match(page, /const target=String\(task\.caseRow\.client_id\)/);
  assert.match(page, /setView\(task\.kind\)/);
  assert.match(page, /Points à traiter/);
});

test('tableau de bord : styles adaptatifs et version applicative', () => {
  assert.match(css, /\.lcbft-dashboard-metrics/);
  assert.match(css, /@media\(max-width:650px\)/);
  assert.equal(pkg.version, '0.6.340');
});
