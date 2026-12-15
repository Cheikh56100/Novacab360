import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../src/strategic/PilotagePerformancePage.jsx', import.meta.url), 'utf8');
test('Pilotage & Performance KPI open their corresponding detailed lists', () => {
  for (const label of ['Départs sur la période','Insatisfaction client','Initiative cabinet','Motifs à qualifier','Honoraires annuels estimés perdus','Actions ouvertes','Actions en retard','Actions terminées']) assert.ok(source.includes(label), label);
  for (const filter of ['all','dissatisfaction','cabinet','to_qualify','fees']) assert.ok(source.includes(`openDepartureDrill('${filter}')`));
  for (const filter of ['open','overdue','done']) assert.ok(source.includes(`openActionsDrill('${filter}')`));
  assert.ok(source.includes('departureDrillRows.map'));
  assert.ok(source.includes('visibleActions.map'));
  assert.ok(source.includes('value={actionsDrillFilter}'));
});
