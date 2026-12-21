import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const reports = fs.readFileSync(new URL('../src/procedures/ReportsPage.jsx', import.meta.url), 'utf8');

test('LCB-FT et maintien de mission ne sont plus accessibles ni embarqués dans Process', () => {
  assert.match(main, /HIDDEN_MODULE_IDS\s*=\s*new Set\(\[[^\]]*'lcbft'[^\]]*'maintien'/);
  assert.match(main, /const visibleModules = modules\.filter\(m => !HIDDEN_MODULE_IDS\.has\(m\.id\)\)/);
  assert.match(main, /if \(HIDDEN_MODULE_IDS\.has\(id\)\) \{ setActive\('overview'\)/);
  assert.doesNotMatch(main, /import LcbftPage from/);
  assert.doesNotMatch(main, /import MaintienMissionPage from/);
  assert.equal(fs.existsSync(new URL('../src/lcbft/LcbftPage.jsx', import.meta.url)), false);
  assert.equal(fs.existsSync(new URL('../src/maintien/MaintienMissionPage.jsx', import.meta.url)), false);
});

test('la passerelle Suivi des bilans est ajoutée au catalogue des passerelles', () => {
  assert.match(main, /id: 'bilan', title: 'Suivi des dépôts de bilans'/);
  assert.match(main, /Échéances, dépôts, attestations, règlements et formalités/);
});

test('les rapports visibles et leurs exports ne lisent ni ne restituent les modules masqués', () => {
  assert.match(reports, /HIDDEN_REPORT_KEYS = new Set\(\['lcbft', 'maintien'\]\)/);
  assert.match(reports, /moduleStats\.filter\(item=>!HIDDEN_REPORT_KEYS\.has\(item.key\)\)/);
  assert.doesNotMatch(reports, /<option value="lcbft"|<option value="maintien"/);
  assert.doesNotMatch(reports, /from\('lcbft_cases'\)|from\('lcbft_questionnaires'\)|from\('lcbft_diligences'\)|from\('pilotage_maintien_missions'\)/);
  assert.doesNotMatch(reports, /<ReportGroup title="Statuts des dossiers LCB-FT"|<ReportGroup title="Décisions de maintien"/);
});
