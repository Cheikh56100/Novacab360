import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const transitionUi = read('../src/transitions/TransitionPage.jsx');
const transitionCore = read('../../../packages/workflows/src/transitions.js');
const closureUi = read('../src/closure/FinMissionPage.jsx');
const closureCore = read('../../../packages/workflows/src/missionClosure.js');
const closureApi = read('../supabase/migrations/20261211_novacab360_atomic_fin_mission_workflows.sql');
test('Process et Compta consomment les mêmes règles de transition et de délégation', () => {
  const compta = read('../../compta/src/transitions/TransitionPage.jsx');
  assert.match(transitionUi, /@novacab\/workflows/);
  assert.match(compta, /@novacab\/workflows/);
  assert.match(transitionCore, /validateTransitionDraft/);
  assert.match(transitionCore, /buildDossierTransitionItems/);
});
test('les libellés de fin de mission sont centralisés sans perdre les anciennes valeurs', () => {
  const compta = read('../../compta/src/closure/FinMissionPage.jsx');
  assert.match(closureUi, /MISSION_DEPARTURE_CATEGORIES/);
  assert.match(compta, /MISSION_DEPARTURE_CATEGORIES/);
  assert.match(closureCore, /novacab_initiative/);
  assert.match(closureCore, /judicial_liquidation/);
});
test('les opérations de fin de mission utilisent les RPC atomiques et protègent le journal', () => {
  assert.match(closureUi, /pilotage_save_fin_mission/);
  assert.match(closureUi, /pilotage_archive_fin_mission_request/);
  assert.match(closureApi, /pilotage_fin_mission_events/);
  assert.match(closureApi, /REVOKE ALL ON public\.pilotage_fins_mission/);
  assert.match(closureApi, /pilotage_guard_archived_fin_mission_status/);
  assert.match(closureApi, /REVOKE ALL ON public\.pilotage_fin_mission_events/);
});
