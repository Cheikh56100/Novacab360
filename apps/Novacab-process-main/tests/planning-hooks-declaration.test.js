import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/bilans/SuiviBilansPage.jsx', import.meta.url), 'utf8');

test('les hooks du planning sont déclarés dans le même useState que les états de page', () => {
  assert.match(page, /\[schemaMissing,setSchemaMissing\]=useState\(false\),\[planningSearch,setPlanningSearch\]=useState\(''\)/);
  assert.doesNotMatch(page, /;\[planningSearch,setPlanningSearch\]=useState/);
});
