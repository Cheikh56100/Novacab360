import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../src/MissionsPage.jsx', import.meta.url), 'utf8');
const repo = readFileSync(new URL('../src/missionsRepository.js', import.meta.url), 'utf8');
const alerts = readFileSync(new URL('../src/AlertsPage.jsx', import.meta.url), 'utf8');
const follow = readFileSync(new URL('../src/FollowPage.jsx', import.meta.url), 'utf8');
const suivi = readFileSync(new URL('../src/suivi/suiviData.js', import.meta.url), 'utf8');

test('Compta lit les missions sociales et juridiques dans le référentiel partagé', () => {
  assert.match(page, /fetchSharedComptaMissions/);
  assert.match(repo, /from\('novacab_missions'\)/);
  assert.match(repo, /from\('novacab_mission_tasks'\)/);
  assert.match(repo, /from\('novacab_mission_events'\)/);
});
test('la création, la modification et l’archivage passent par les tables communes', () => {
  assert.match(page, /createSharedComptaMission/);
  assert.match(page, /updateSharedComptaMission/);
  assert.match(page, /archiveSharedComptaMission/);
  assert.match(repo, /archived_at/);
});
test('les tâches créées dans Compta sont partagées et historisées', () => {
  assert.match(page, /novacab_mission_tasks/);
  assert.match(page, /writeSharedMissionEvent/);
  assert.match(page, /Tâches partagées/);
});
test('les alertes et le suivi des dossiers consomment le modèle commun', () => {
  assert.match(alerts, /missions: 'novacab_missions'/);
  assert.match(follow, /missions: 'novacab_missions'/);
  assert.match(suivi, /missions: 'novacab_missions'/);
  assert.match(suivi, /mapSharedMissionToCompta/);
});

test('le Planning utilise le référentiel partagé pour les tâches autonomes et conserve leurs événements', () => {
  const planning = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
  const taskRepo = readFileSync(new URL('../../../packages/tasks/src/repository.js', import.meta.url), 'utf8');
  const mapping = readFileSync(new URL('../../../packages/tasks/src/mapping.js', import.meta.url), 'utf8');
  assert.match(planning, /fetchSharedTasks\(member\.portefeuille_id\)/);
  assert.match(taskRepo, /from\('novacab_mission_tasks'\)/);
  assert.match(taskRepo, /from\('novacab_mission_events'\)/);
  assert.match(mapping, /mission_id: null/);
  for (const field of ['client_id','category','start_time','duration_minutes','expected_item','recurrence','recurrence_end','archived_at']) assert.ok(mapping.includes(field), field);
});
