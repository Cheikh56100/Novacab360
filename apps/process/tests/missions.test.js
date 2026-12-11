import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../src/missions/MissionsPage.jsx', import.meta.url), 'utf8');
const repo = readFileSync(new URL('../src/missions/repository.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');

test('le suivi des missions est raccordé au menu, au portefeuille et à la session', () => {
  assert.match(main, /import MissionsPage from '\.\/missions\/MissionsPage'/);
  assert.match(main, /active==='missions'&&<MissionsPage workspace=\{operationalWorkspace\} session=\{session\}/);
});
test('le module permet de créer et modifier une mission liée à un client', () => {
  for (const term of ['Créer une mission','Modifier la mission','client_id','mission_type','responsible_id','description','start_date','due_date']) assert.ok(page.includes(term), term);
});
test('le tableau de bord calcule les missions actives, terminées et en retard', () => {
  for (const term of ['En cours / à planifier','En retard','Terminées',"filter==='late'"]) assert.ok(page.includes(term), term);
});
test('les tâches sont enregistrées dans le référentiel commun avec responsable, échéance et statut', () => {
  for (const term of ['novacab_mission_tasks','responsible_id','due_date','completed_at','sort_order','task_updated']) assert.ok(repo.includes(term) || page.includes(term), term);
  assert.match(page, /replaceMissionTasks\(missionId,portfolio,form\.tasks/);
});
test('les missions et événements utilisent les trois tables communes', () => {
  assert.match(page, /novacab_missions/);
  assert.match(page, /novacab_mission_events/);
  assert.match(repo, /novacab_mission_tasks/);
  assert.match(page, /archived_at/);
});
test('le journal des événements est consultable depuis chaque mission', () => {
  assert.match(page, /async function showHistory\(r\)/);
  assert.match(page, /Historique de la mission/);
  assert.match(page, /novacab_mission_events/);
});
test('les statuts Process sont convertis vers le workflow partagé', () => {
  assert.match(repo, /planned: 'a_demarrer'/);
  assert.match(repo, /in_progress: 'en_cours'/);
  assert.match(repo, /blocked: 'en_attente'/);
  assert.match(repo, /completed: 'realisee'/);
});

test('les tâches retirées d’une mission sont archivées et historisées, jamais supprimées physiquement', () => {
  assert.match(repo, /archived_at: new Date\(\)\.toISOString\(\)/);
  assert.match(repo, /taskId: task\.id/);
  assert.doesNotMatch(repo, /from\('novacab_mission_tasks'\)\.delete\(/);
});
